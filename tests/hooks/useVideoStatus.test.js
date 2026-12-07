import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

vi.mock('../../src/service/VideoGenerationService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, getVideoMetadata: vi.fn()};
});

import useVideoStatus, {FAST_POLL_MILLISECONDS} from '../../src/hooks/useVideoStatus.js';
import {getVideoMetadata} from '../../src/service/VideoGenerationService.js';

describe('useVideoStatus', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
    });

    afterEach(() => vi.useRealTimers());

    it('polls a pending video until it completes, then stops', async () => {
        getVideoMetadata
            .mockResolvedValueOnce({videoId: 'v1', status: 'in_progress', progress: 50})
            .mockResolvedValueOnce({videoId: 'v1', status: 'completed', progress: 100});

        const {result} = renderHook(() => useVideoStatus({videoId: 'v1', status: 'queued', progress: 0}));

        await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MILLISECONDS));
        expect(result.current.status).toBe('in_progress');

        await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MILLISECONDS));
        expect(result.current.status).toBe('completed');

        await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MILLISECONDS * 4));
        expect(getVideoMetadata).toHaveBeenCalledTimes(2);
    });

    it('does not poll a finished video', async () => {
        renderHook(() => useVideoStatus({videoId: 'v1', status: 'completed'}));

        await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MILLISECONDS * 3));
        expect(getVideoMetadata).not.toHaveBeenCalled();
    });

    it('keeps polling after a failed lookup', async () => {
        getVideoMetadata
            .mockRejectedValueOnce(new Error('offline'))
            .mockResolvedValueOnce({videoId: 'v1', status: 'failed', errorCode: 'GENERATION_FAILED'});

        const {result} = renderHook(() => useVideoStatus({videoId: 'v1', status: 'in_progress'}));

        await act(async () => vi.advanceTimersByTimeAsync(FAST_POLL_MILLISECONDS * 2));
        expect(result.current.status).toBe('failed');
    });
});
