import {describe, it, expect, vi, beforeEach} from 'vitest';
import {createPortal} from 'react-dom';
import {fireEvent, render, screen, within} from '@testing-library/react';

const device = vi.hoisted(() => ({isMobile: true}));

vi.mock('../../src/hooks/useIsMobile.js', () => ({default: () => device.isMobile}));

vi.mock('../../src/service/Model3dService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, fetchModel3dFile: vi.fn(async () => new Blob(['solid']))};
});

vi.mock('../../src/model3d/Model3dViewer.jsx', () => ({
    default: ({label, zoomSlot, onFullScreen}) => (
        <>
            <div role="img" aria-label={label}/>
            {zoomSlot && createPortal(<button type="button">Reset zoom</button>, zoomSlot)}
            {onFullScreen && <button type="button" onClick={onFullScreen}>Full screen</button>}
        </>
    ),
}));

import Model3dPreview from '../../src/model3d/Model3dPreview.jsx';
import {fetchModel3dFile} from '../../src/service/Model3dService.js';

const preview = <Model3dPreview modelId="m-1" label="A plate" dimensionsMm={[60, 40, 5]}/>;

describe('3D model full screen', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        device.isMobile = true;
    });

    it('opens the model with its controls, without loading it again, and closes', async () => {
        render(preview);
        const opener = await screen.findByRole('button', {name: 'Full screen'});
        opener.focus();
        fireEvent.click(opener);

        const dialog = screen.getByRole('dialog', {name: 'A plate, full screen'});
        expect(within(dialog).queryByRole('img', {name: 'A plate'})).not.toBeNull();
        expect(within(dialog).queryByRole('button', {name: 'Reset zoom'})).not.toBeNull();
        expect(within(dialog).queryByRole('switch', {name: 'Dimensions'})).not.toBeNull();
        expect(within(dialog).queryByRole('button', {name: 'Full screen'})).toBeNull();
        expect(fetchModel3dFile).toHaveBeenCalledTimes(1);

        fireEvent.click(within(dialog).getByRole('button', {name: 'Close full screen'}));
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(document.activeElement).toBe(opener);
    });

    it('keeps its keys from the gallery viewer around it', async () => {
        const onKeyDown = vi.fn();
        render(<div onKeyDown={onKeyDown}>{preview}</div>);
        fireEvent.click(await screen.findByRole('button', {name: 'Full screen'}));

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowRight'});
        expect(screen.queryByRole('dialog')).not.toBeNull();
        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'Escape'});
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(onKeyDown).not.toHaveBeenCalled();
    });

    it('stays open when turning the phone makes the screen wide', async () => {
        const {rerender} = render(preview);
        fireEvent.click(await screen.findByRole('button', {name: 'Full screen'}));

        device.isMobile = false;
        rerender(<Model3dPreview modelId="m-1" label="A plate" dimensionsMm={[60, 40, 5]}/>);
        expect(screen.queryByRole('dialog')).not.toBeNull();
    });

    it('is not offered on a desktop', async () => {
        device.isMobile = false;
        render(preview);
        await screen.findByRole('img', {name: 'A plate'});

        expect(screen.queryByRole('button', {name: 'Full screen'})).toBeNull();
    });
});
