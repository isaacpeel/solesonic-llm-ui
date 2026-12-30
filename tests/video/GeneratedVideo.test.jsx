import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, waitFor, fireEvent} from '@testing-library/react';

vi.mock('../../src/service/VideoGenerationService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, fetchVideoBlob: vi.fn(), getVideoMetadata: vi.fn()};
});

vi.mock('../../src/hooks/useSignedInUserId.js', () => ({
    default: () => 'user-1',
}));

vi.mock('../../src/context/useFeatureFlags.jsx', () => ({useFeatureFlags: () => ({mediaDetails: true})}));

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

    it('shows a progress bar labelled with what the render is doing', () => {
        render(<GeneratedVideo video={{videoId: 'v1', status: 'in_progress', seconds: 20, progress: 37,
            progressMessage: 'Segment 2 of 2: Rendering, step 8 of 20'}}/>);

        const progressBar = screen.getByRole('progressbar');
        expect(progressBar.getAttribute('aria-valuenow')).toBe('37');
        expect(screen.queryByText('Segment 2 of 2: Rendering, step 8 of 20')).not.toBeNull();
    });

    it('labels the bar as starting before the service reports anything', () => {
        render(<GeneratedVideo video={{videoId: 'v1', status: 'queued', seconds: 10, progress: 0}}/>);

        expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
        expect(screen.queryByText('Starting')).not.toBeNull();
    });

    it('gives the frame the shape the video was asked for', () => {
        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'in_progress', seconds: 5, size: '720x1280'}}/>);

        expect(container.querySelector('.generated-video').dataset.orientation).toBe('portrait');
        expect(container.querySelector('.generated-video-frame').style.aspectRatio).toBe('720 / 1280');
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

    it('lays out its footer like a generated image: download and details', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', seconds: 5, size: '1280x720', prompt: 'A fox'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());

        const actionLabels = Array.from(container.querySelectorAll('.media-actions .media-action'))
            .map((action) => action.textContent.replace(/\s+/g, ' ').trim());

        expect(actionLabels).toEqual(['Download', 'Details▾']);
        expect(screen.queryByText(/5 s video/)).toBeNull();
    });

    it('offers share between download and details to its owner', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', userId: 'user-1', status: 'completed', prompt: 'A fox'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());

        const actionLabels = Array.from(container.querySelectorAll('.media-actions .media-action'))
            .map((action) => action.textContent.replace(/\s+/g, ' ').trim());

        expect(actionLabels).toEqual(['Download', 'Share', 'Details▾']);
    });

    it('keeps the prompt, length and size under details, folded away until asked for', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', seconds: 5, size: '1280x720',
            prompt: 'A fox', revisedPrompt: 'A red fox trots through snow at dusk. Wind hisses.'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
        expect(container.querySelector('.media-details')).toBeNull();

        const detailsButton = screen.getByRole('button', {name: /Details/});
        expect(detailsButton.getAttribute('aria-expanded')).toBe('false');

        fireEvent.click(detailsButton);

        const metadata = container.querySelector('.media-details');
        expect(detailsButton.getAttribute('aria-expanded')).toBe('true');
        expect(metadata.textContent).toContain('A fox');
        expect(metadata.textContent).toContain('A red fox trots through snow');
        expect(metadata.textContent).toContain('5 s');
        expect(metadata.textContent).toContain('1280x720');
    });

    it('shows no revised prompt when it is unchanged', async () => {
        fetchVideoBlob.mockResolvedValue(new Blob(['mp4'], {type: 'video/mp4'}));

        const {container} = render(<GeneratedVideo video={{videoId: 'v1', status: 'completed', prompt: 'A fox', revisedPrompt: 'A fox'}}/>);

        await waitFor(() => expect(container.querySelector('video')).not.toBeNull());
        fireEvent.click(screen.getByRole('button', {name: /Details/}));

        expect(screen.queryByText('Revised')).toBeNull();
    });

    it('says so when a finished clip cannot be loaded', async () => {
        fetchVideoBlob.mockRejectedValue(Object.assign(new Error('gone'), {status: 404}));

        render(<GeneratedVideo video={{videoId: 'v1', status: 'completed'}}/>);

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('no longer available'));
    });
});
