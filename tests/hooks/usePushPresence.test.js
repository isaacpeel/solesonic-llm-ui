import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

vi.mock('../../src/service/PushPresenceService.js', () => ({
    default: {view: vi.fn(), leave: vi.fn()},
}));

import pushPresenceService from '../../src/service/PushPresenceService.js';
import usePushPresence from '../../src/hooks/usePushPresence.js';

let visibility = 'visible';

function setVisibility(state) {
    visibility = state;
    document.dispatchEvent(new Event('visibilitychange'));
}

async function flush() {
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });
}

describe('usePushPresence', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        visibility = 'visible';
        Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => visibility});
        pushPresenceService.view.mockReset().mockResolvedValue({heartbeatSeconds: 15});
        pushPresenceService.leave.mockReset().mockResolvedValue(null);
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('reports a visible chat and keeps reporting on the heartbeat the API gives', async () => {
        renderHook(() => usePushPresence('chat-1'));
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(1);
        const viewerId = pushPresenceService.view.mock.calls[0][1];

        await act(async () => {
            vi.advanceTimersByTime(15_000);
        });
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(2);
        expect(pushPresenceService.view).toHaveBeenLastCalledWith('chat-1', viewerId);
    });

    it('leaves the moment the page is hidden and stops reporting', async () => {
        renderHook(() => usePushPresence('chat-1'));
        await flush();
        const viewerId = pushPresenceService.view.mock.calls[0][1];

        act(() => setVisibility('hidden'));

        expect(pushPresenceService.leave).toHaveBeenCalledWith('chat-1', viewerId);

        await act(async () => {
            vi.advanceTimersByTime(60_000);
        });

        expect(pushPresenceService.view).toHaveBeenCalledTimes(1);
    });

    it('reports again when the user comes back', async () => {
        renderHook(() => usePushPresence('chat-1'));
        await flush();

        act(() => setVisibility('hidden'));
        act(() => setVisibility('visible'));
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(2);
    });

    it('takes back a report that was still in flight when the page was hidden', async () => {
        let answer;
        pushPresenceService.view.mockReturnValueOnce(new Promise((resolve) => {
            answer = resolve;
        }));

        renderHook(() => usePushPresence('chat-1'));
        act(() => setVisibility('hidden'));
        pushPresenceService.leave.mockClear();

        await act(async () => {
            answer({heartbeatSeconds: 15});
        });
        await flush();

        expect(pushPresenceService.leave).toHaveBeenCalledTimes(1);
    });

    it('keeps reporting when the page is shown again before an in-flight report lands', async () => {
        let answer;
        pushPresenceService.view.mockReturnValueOnce(new Promise((resolve) => {
            answer = resolve;
        }));

        renderHook(() => usePushPresence('chat-1'));
        act(() => setVisibility('hidden'));
        act(() => setVisibility('visible'));

        await act(async () => {
            answer({heartbeatSeconds: 15});
        });
        await flush();

        expect(pushPresenceService.leave).not.toHaveBeenCalled();

        await act(async () => {
            vi.advanceTimersByTime(15_000);
        });
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(2);
    });

    it('does not report while the page starts hidden', async () => {
        visibility = 'hidden';

        renderHook(() => usePushPresence('chat-1'));
        await flush();

        expect(pushPresenceService.view).not.toHaveBeenCalled();
    });

    it('leaves the old chat and reports the new one when the chat changes', async () => {
        const {rerender} = renderHook(({chatId}) => usePushPresence(chatId), {initialProps: {chatId: 'chat-1'}});
        await flush();

        rerender({chatId: 'chat-2'});
        await flush();

        expect(pushPresenceService.leave).toHaveBeenCalledWith('chat-1', expect.any(String));
        expect(pushPresenceService.view).toHaveBeenLastCalledWith('chat-2', expect.any(String));
    });

    it('leaves on unmount and reports nothing without a chat', async () => {
        const {unmount} = renderHook(() => usePushPresence('chat-1'));
        await flush();
        unmount();

        expect(pushPresenceService.leave).toHaveBeenCalledTimes(1);

        renderHook(() => usePushPresence(null));
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(1);
    });

    it('retries a failed report while the chat stays visible', async () => {
        pushPresenceService.view.mockRejectedValueOnce(new Error('offline'));

        renderHook(() => usePushPresence('chat-1'));
        await flush();
        await act(async () => {
            vi.advanceTimersByTime(5_000);
        });
        await flush();

        expect(pushPresenceService.view).toHaveBeenCalledTimes(2);
    });
});
