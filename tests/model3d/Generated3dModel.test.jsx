import {describe, it, expect, vi, beforeEach} from 'vitest';
import {createPortal} from 'react-dom';
import {render, screen, waitFor, fireEvent} from '@testing-library/react';

vi.mock('../../src/service/Model3dService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, fetchModel3dFile: vi.fn(), getModel3dMetadata: vi.fn()};
});

vi.mock('../../src/model3d/Model3dViewer.jsx', () => ({
    default: ({stl, label, dimensionsMm, zoomSlot}) => (
        <>
            <div role="img" aria-label={label} data-bytes={stl.byteLength} data-dimensions={dimensionsMm?.join(' ') ?? 'none'}/>
            {zoomSlot && createPortal(<button type="button">Reset zoom</button>, zoomSlot)}
        </>
    ),
}));

vi.mock('../../src/context/useFeatureFlags.jsx', () => ({useFeatureFlags: () => ({mediaDetails: true})}));

import Generated3dModel from '../../src/model3d/Generated3dModel.jsx';
import {fetchModel3dFile} from '../../src/service/Model3dService.js';

const PART = {
    modelId: '12345678-aaaa', kind: 'part', status: 'completed', prompt: 'A plate, 60 x 40 mm',
    formats: ['stl', '3mf', 'step'], dimensionsMm: [60, 40.04, 5.55],
};

describe('Generated3dModel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        globalThis.URL.createObjectURL = vi.fn(() => 'blob:model');
        globalThis.URL.revokeObjectURL = vi.fn();
        fetchModel3dFile.mockImplementation(async () => new Blob(['solid']));
    });

    it('shows what is being done while it is made, and loads nothing', () => {
        render(<Generated3dModel model={{...PART, status: 'in_progress', progress: 40, progressMessage: 'Building the part'}}/>);

        expect(screen.getByRole('status').textContent).toContain('Designing 3D part');
        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('40');
        expect(screen.queryByText('Building the part')).not.toBeNull();
        expect(fetchModel3dFile).not.toHaveBeenCalled();
    });

    it('says that a model is a change to another one', async () => {
        const {rerender} = render(<Generated3dModel model={{...PART, edited: true, status: 'in_progress'}}/>);
        expect(screen.getByRole('status').textContent).toContain('Changing 3D model');

        rerender(<Generated3dModel model={{...PART, modelId: '87654321-bbbb', edited: true}}/>);
        fireEvent.click(await screen.findByRole('button', {name: /details/i}));
        expect(screen.queryByText('Change to a 3D model')).not.toBeNull();
    });

    it('explains a failure in the words the API sent', () => {
        render(<Generated3dModel model={{...PART, status: 'failed', errorMessage: 'No design passed its checks.'}}/>);

        expect(screen.getByRole('alert').textContent).toBe('No design passed its checks.');
    });

    it('draws the STL and shows the measured size', async () => {
        render(<Generated3dModel model={PART}/>);

        const viewer = await screen.findByRole('img', {name: PART.prompt});
        expect(viewer.dataset.bytes).toBe('5');
        expect(fetchModel3dFile).toHaveBeenCalledWith(PART.modelId, 'stl', expect.anything());
        expect(screen.queryByText(/60 × 40 × 5.5 mm · Check the measurements/)).not.toBeNull();
    });

    it('shows what to check before printing, once it is made', () => {
        const notes = ['Check this before printing: it runs into the box.'];
        const {rerender} = render(<Generated3dModel model={{...PART, notes}}/>);
        expect(screen.queryByText(notes[0])).not.toBeNull();

        rerender(<Generated3dModel model={{...PART, notes, modelId: '1', status: 'in_progress'}}/>);
        expect(screen.queryByText(notes[0])).toBeNull();
    });

    it('draws the dimensions until they are switched off', async () => {
        render(<Generated3dModel model={PART}/>);

        const viewer = await screen.findByRole('img', {name: PART.prompt});
        const toggle = screen.getByRole('switch', {name: 'Dimensions'});
        expect(viewer.dataset.dimensions).toBe('60 40.04 5.55');
        expect(toggle.getAttribute('aria-checked')).toBe('true');

        fireEvent.click(toggle);
        expect(viewer.dataset.dimensions).toBe('none');
        expect(toggle.getAttribute('aria-checked')).toBe('false');

        fireEvent.click(toggle);
        expect(viewer.dataset.dimensions).toBe('60 40.04 5.55');
    });

    it('puts the zoom buttons left of the downloads', async () => {
        render(<Generated3dModel model={PART}/>);
        await screen.findByRole('button', {name: 'Reset zoom'});

        const footer = screen.getByRole('button', {name: 'Download STL'}).parentElement;
        const names = [...footer.querySelectorAll('button')].map((button) => button.textContent);
        expect(names.slice(0, 2)).toEqual(['Reset zoom', 'STL']);
    });

    it('offers no dimensions for a model without a measured size', async () => {
        render(<Generated3dModel model={{...PART, dimensionsMm: null}}/>);
        await screen.findByRole('img', {name: PART.prompt});

        expect(screen.queryByRole('switch', {name: 'Dimensions'})).toBeNull();
    });

    it('downloads each format under a readable name', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function record() {
            click.names = [...(click.names || []), this.download];
        });
        render(<Generated3dModel model={PART}/>);
        await screen.findByRole('img', {name: PART.prompt});

        fireEvent.click(screen.getByRole('button', {name: 'Download STEP'}));

        await waitFor(() => expect(click.names).toEqual(['a-plate-60-x-40-mm-12345678.step']));
        expect(fetchModel3dFile).toHaveBeenLastCalledWith(PART.modelId, 'step');
        expect(screen.queryByRole('button', {name: 'Download 3MF'})).not.toBeNull();
        click.mockRestore();
    });

    it('says when a download fails', async () => {
        render(<Generated3dModel model={PART}/>);
        await screen.findByRole('img', {name: PART.prompt});
        fetchModel3dFile.mockRejectedValueOnce(new Error('offline'));

        fireEvent.click(screen.getByRole('button', {name: 'Download STL'}));

        expect((await screen.findByRole('alert')).textContent).toContain('could not be downloaded');
    });
});
