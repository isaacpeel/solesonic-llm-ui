import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router';

vi.mock('../../src/service/MediaShareService.js', async (importOriginal) => ({
    ...await importOriginal(),
    default: {get: vi.fn(), fetchContentBlob: vi.fn(), fetchThumbnailBlob: vi.fn()},
}));

vi.mock('loglevel', () => ({
    default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()},
}));

import SharedMediaScreen from '../../src/mediashare/SharedMediaScreen.jsx';
import mediaShareService from '../../src/service/MediaShareService.js';
import {ApiError} from '../../src/client/ApiClient.js';

function renderScreen() {
    return render(
        <MemoryRouter initialEntries={['/shared/media/share-1']}>
            <Routes>
                <Route path="/shared/media/:shareId" element={<SharedMediaScreen/>}/>
            </Routes>
        </MemoryRouter>,
    );
}

beforeEach(() => {
    vi.clearAllMocks();
    globalThis.URL.createObjectURL = vi.fn(() => 'blob:shared');
    globalThis.URL.revokeObjectURL = vi.fn();
    mediaShareService.fetchContentBlob.mockResolvedValue(new Blob(['x']));
    mediaShareService.fetchThumbnailBlob.mockResolvedValue(new Blob(['y']));
});

describe('SharedMediaScreen', () => {
    it('shows an image shared with the viewer', async () => {
        mediaShareService.get.mockResolvedValue({shareId: 'share-1', kind: 'IMAGE', mediaId: 'img-1', name: 'Sunset',
            ownerUsername: 'ada', sharedByMe: false, contentType: 'image/png'});

        renderScreen();

        expect(await screen.findByRole('heading', {name: 'Sunset'})).toBeTruthy();
        expect(screen.getByText('ada shared this image with you')).toBeTruthy();
        expect((await screen.findByRole('img', {name: 'Sunset'})).getAttribute('src')).toBe('blob:shared');
        expect(mediaShareService.fetchContentBlob).toHaveBeenCalledWith('share-1', expect.anything());
        expect(mediaShareService.fetchThumbnailBlob).not.toHaveBeenCalled();
        expect(screen.getByRole('link', {name: 'Download'})).toBeTruthy();
    });

    it('shows a shared video with its poster', async () => {
        mediaShareService.get.mockResolvedValue({shareId: 'share-1', kind: 'VIDEO', mediaId: 'vid-1', name: null,
            recipientUsername: 'bob', sharedByMe: true, contentType: 'video/mp4'});

        renderScreen();

        expect(await screen.findByText('You shared this video with bob')).toBeTruthy();
        expect(await screen.findByLabelText('Shared video')).toBeTruthy();
        expect(mediaShareService.fetchThumbnailBlob).toHaveBeenCalledWith('share-1', expect.anything());
    });

    it('tells anyone else the item is not available to them', async () => {
        mediaShareService.get.mockRejectedValue(new ApiError({message: 'not found', status: 404}));

        renderScreen();

        expect((await screen.findByRole('alert')).textContent).toMatch(/isn.t available to you/);
        expect(mediaShareService.fetchContentBlob).not.toHaveBeenCalled();
    });
});
