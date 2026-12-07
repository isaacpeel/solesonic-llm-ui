import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor} from '@testing-library/react';

vi.mock('../../src/service/VideoGenerationService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, fetchVideoBlob: vi.fn(), getVideoMetadata: vi.fn()};
});

import GeneratedVideo from '../../src/video/GeneratedVideo.jsx';
import {fetchVideoBlob} from '../../src/service/VideoGenerationService.js';

describe('GeneratedVideo', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        globalThis.URL.createObjectURL = vi.fn(() => 'blob:video');
        globalThis.URL.revokeObjectURL = vi.fn();
    });

    it('shows a pending card with the expected time while it renders', () => {
        render(<GeneratedVideo video={{videoId: 'v1', status: 'in_progress', seconds: 30, progress: 50}}/>);

        expect(screen.getByRole('status').textContent).toContain('Generating 30 s video');
        expect(screen.getByRole('status').textContent).toContain('Usually about 41 min');
        expect(screen.getByRole('status').textContent).toContain('50%');
        expect(fetchVideoBlob).not.toHaveBeenCalled();
    });

    it('explains a failure', () => {
        render(<GeneratedVideo video={{videoId: 'v1', status: 'failed', errorCode: 'GENERATION_TIMEOUT'}}/>);

        expect(screen.getByRole('alert').textContent).toContain('took too long');
    });

    it('plays a finished clip fetched with credentials, and offers a download', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', seconds: 5, size: '1280x720', prompt: 'A fox'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
        expect(fetchVideoBlob).toHaveBeenCalledWith('v1', expect.anything());
        expect(container.querySelector('video').getAttribute('src')).toBe('blob:video');
        expect(screen.getByRole('link', {name: 'Download'}).getAttribute('download')).toBe('a-fox-v1.mp4');
    });

    it('offers the rewritten prompt, folded away, once the clip is ready', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', prompt: 'A fox',
            revisedPrompt: 'A red fox trots through snow at dusk. Wind hisses.'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
        const details = container.querySelector('details.generated-video-prompt');
        expect(details).not.toBeNull();
        expect(details.open).toBe(false);
        expect(screen.getByText('Prompt used')).toBeTruthy();
        expect(details.textContent).toContain('A red fox trots through snow');
    });

    it('shows no rewritten prompt when there is none or it is unchanged', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', prompt: 'A fox', revisedPrompt: 'A fox'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
        expect(container.querySelector('details')).toBeNull();
    });

    it('says so when a finished clip cannot be loaded', async () => {
        fetchVideoBlob.mockRejectedValue(Object.assign(new Error('gone'), {status: 404}));

        render(<GeneratedVideo video={{videoId: 'v1', status: 'completed'}}/>);

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('no longer available'));
    });
});
