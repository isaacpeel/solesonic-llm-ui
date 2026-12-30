import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {renderHook, act} from '@testing-library/react';

let chatTurn;
let hiddenCallback;
let resumedCallback;

vi.mock('../../src/context/useChatTurn.jsx', () => ({
    useChatTurn: () => chatTurn,
}));

vi.mock('../../src/util/pageLifecycle.js', () => ({
    isPageHidden: vi.fn().mockReturnValue(false),
    observePageHidden: vi.fn((callback) => {
        hiddenCallback = callback;
        return () => {
            hiddenCallback = null;
        };
    }),
    observePageResumed: vi.fn((callback) => {
        resumedCallback = callback;
        return () => {
            resumedCallback = null;
        };
    }),
}));

import {isPageHidden} from '../../src/util/pageLifecycle.js';
import useReloadOnNewBuild, {
    CHECK_INTERVAL_MILLISECONDS,
    RELOADED_FOR_BUILD_KEY,
} from '../../src/update/useReloadOnNewBuild.js';

function renderReloader({latestBuildId = 'build-2', currentBuildId = 'build-1'} = {}) {
    const reload = vi.fn();
    const fetchBuildId = vi.fn().mockResolvedValue(latestBuildId);
    const rendered = renderHook(() => useReloadOnNewBuild({currentBuildId, fetchBuildId, reload}));

    return {reload, fetchBuildId, ...rendered};
}

async function runIntervalCheck() {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MILLISECONDS);
    });
}

async function resume() {
    await act(async () => {
        await resumedCallback();
    });
}

it('offers the reload to someone looking at the page, but not during a turn', async () => {
    const {result, rerender, reload} = renderReloader();
    expect(result.current.updateReady).toBe(false);

    await runIntervalCheck();
    expect(result.current.updateReady).toBe(true);
    expect(reload).not.toHaveBeenCalled();

    const idleTurn = chatTurn;
    chatTurn = {...idleTurn, turnInProgress: true};
    rerender();
    expect(result.current.updateReady).toBe(false);

    chatTurn = idleTurn;
    rerender();
    act(() => result.current.reloadNow());
    expect(reload).toHaveBeenCalledTimes(1);
});

it('checks at once when a part of the page no longer loads', async () => {
    const {result} = renderReloader();

    await act(async () => {
        window.dispatchEvent(new Event('vite:preloadError'));
    });

    expect(result.current.updateReady).toBe(true);
});

function hide() {
    isPageHidden.mockReturnValue(true);
    act(() => hiddenCallback());
}

beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    isPageHidden.mockReturnValue(false);
    chatTurn = {turnInProgress: false, activeElicitation: null, getMessageTextRef: {current: () => ''}};
});

afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
});

describe('useReloadOnNewBuild', () => {
    it('does not reload a visible page when a new build is found, but reloads once it is hidden', async () => {
        const {reload} = renderReloader();

        await runIntervalCheck();
        expect(reload).not.toHaveBeenCalled();

        hide();
        expect(reload).toHaveBeenCalledOnce();
        expect(sessionStorage.getItem(RELOADED_FOR_BUILD_KEY)).toBe('build-2');
    });

    it('reloads straight away when the check runs while the page is hidden', async () => {
        isPageHidden.mockReturnValue(true);
        const {reload} = renderReloader();

        await runIntervalCheck();

        expect(reload).toHaveBeenCalledOnce();
    });

    it('reloads when the page is resumed onto a new build', async () => {
        const {reload} = renderReloader();

        await resume();

        expect(reload).toHaveBeenCalledOnce();
    });

    it('does nothing while the running build is the latest', async () => {
        const {reload} = renderReloader({latestBuildId: 'build-1'});

        await resume();
        hide();

        expect(reload).not.toHaveBeenCalled();
    });

    it('does nothing when the version cannot be fetched', async () => {
        const {reload} = renderReloader({latestBuildId: null});

        await resume();
        hide();

        expect(reload).not.toHaveBeenCalled();
    });

    it('never checks without a build id of its own', async () => {
        const {reload, fetchBuildId} = renderReloader({currentBuildId: null});

        await runIntervalCheck();

        expect(fetchBuildId).not.toHaveBeenCalled();
        expect(reload).not.toHaveBeenCalled();
    });

    it('does not reload again for a build it already reloaded for', async () => {
        sessionStorage.setItem(RELOADED_FOR_BUILD_KEY, 'build-2');
        const {reload} = renderReloader();

        await resume();

        expect(reload).not.toHaveBeenCalled();
    });

    it('waits for a turn in progress to finish', async () => {
        chatTurn = {...chatTurn, turnInProgress: true};
        isPageHidden.mockReturnValue(true);
        const {reload, rerender} = renderReloader();

        await runIntervalCheck();
        expect(reload).not.toHaveBeenCalled();

        chatTurn = {...chatTurn, turnInProgress: false};
        rerender();

        expect(reload).toHaveBeenCalledOnce();
    });

    it('waits for an open elicitation to close', async () => {
        chatTurn = {...chatTurn, activeElicitation: {id: 'elicitation-1'}};
        isPageHidden.mockReturnValue(true);
        const {reload, rerender} = renderReloader();

        await runIntervalCheck();
        expect(reload).not.toHaveBeenCalled();

        chatTurn = {...chatTurn, activeElicitation: null};
        rerender();

        expect(reload).toHaveBeenCalledOnce();
    });

    it('keeps a draft in the composer by not reloading', async () => {
        chatTurn = {...chatTurn, getMessageTextRef: {current: () => 'half written'}};
        const {reload} = renderReloader();

        await resume();
        hide();

        expect(reload).not.toHaveBeenCalled();
    });

    it('stops checking on unmount', async () => {
        const {fetchBuildId, unmount} = renderReloader();

        unmount();
        await runIntervalCheck();

        expect(fetchBuildId).not.toHaveBeenCalled();
        expect(hiddenCallback).toBeNull();
        expect(resumedCallback).toBeNull();
    });
});
