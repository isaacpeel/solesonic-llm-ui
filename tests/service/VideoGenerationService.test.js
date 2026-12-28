import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({
    default: {get: vi.fn(), post: vi.fn(), getBlob: vi.fn(), delete: vi.fn()},
}));

import apiClient from '../../src/client/ApiClient.js';
import {
    estimatedMinutes,
    getVideoMetadata,
    isVideoPending,
    normalizeGeneratedVideo,
    startErrorMessage,
    startVideo,
    videoErrorMessage,
} from '../../src/service/VideoGenerationService.js';

describe('VideoGenerationService', () => {
    beforeEach(() => vi.clearAllMocks());

    it('normalizes a video reference and fills defaults', () => {
        expect(normalizeGeneratedVideo({videoId: 'v1', status: 'in_progress', progress: 50, seconds: 8, prompt: 'waves'}))
            .toMatchObject({videoId: 'v1', status: 'in_progress', progress: 50, seconds: 8, prompt: 'waves', errorCode: null});
        expect(normalizeGeneratedVideo({id: 'v2'})).toMatchObject({videoId: 'v2', status: 'queued', progress: 0, seconds: null, revisedPrompt: null});
        expect(normalizeGeneratedVideo({videoId: 'v3', revisedPrompt: 'A red fox trots'}).revisedPrompt).toBe('A red fox trots');
    });

    it('knows which statuses are still rendering', () => {
        expect(isVideoPending({status: 'queued'})).toBe(true);
        expect(isVideoPending({status: 'in_progress'})).toBe(true);
        expect(isVideoPending({status: 'completed'})).toBe(false);
        expect(isVideoPending({status: 'failed'})).toBe(false);
    });

    it('estimates minutes from the length as the API does', () => {
        expect(estimatedMinutes(5)).toBe(8);
        expect(estimatedMinutes(60)).toBe(81);
        expect(estimatedMinutes(null)).toBe(8);
    });

    it('starts a video with only the fields that are set', async () => {
        apiClient.post.mockResolvedValue({videoId: 'v1', status: 'queued', seconds: 8});

        const video = await startVideo({prompt: 'she waves', seconds: 8, referenceImageId: 'img1', chatMessageId: 'msg1'});

        expect(apiClient.post).toHaveBeenCalledWith(expect.stringMatching(/\/videos$/),
            {prompt: 'she waves', seconds: 8, referenceImageId: 'img1', chatMessageId: 'msg1'});
        expect(video.videoId).toBe('v1');

        await startVideo({prompt: 'x'});
        expect(apiClient.post).toHaveBeenLastCalledWith(expect.any(String), {prompt: 'x'});
    });

    it('reads a status from the metadata endpoint', async () => {
        apiClient.get.mockResolvedValue({videoId: 'v1', status: 'completed', progress: 100});

        await expect(getVideoMetadata('v1')).resolves.toMatchObject({status: 'completed', progress: 100});
        expect(apiClient.get).toHaveBeenCalledWith(expect.stringMatching(/\/videos\/v1\/metadata$/));
    });

    it('prefers the server message for a refused start, else the status', () => {
        expect(startErrorMessage({serverMessage: 'A video is already being made.'})).toBe('A video is already being made.');
        expect(startErrorMessage({status: 429})).toBe(videoErrorMessage('RATE_LIMITED'));
        expect(startErrorMessage({status: 503})).toBe(videoErrorMessage('BACKEND_UNAVAILABLE'));
        expect(startErrorMessage(new Error('x'))).toBe(videoErrorMessage('INTERNAL'));
    });
});
