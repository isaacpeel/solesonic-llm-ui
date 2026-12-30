import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, render, screen} from '@testing-library/react';

vi.mock('../../src/service/FeatureFlagService.js', () => ({default: {isEnabled: vi.fn()}}));

import featureFlagService from '../../src/service/FeatureFlagService.js';
import {FLAG_POLL_MILLISECONDS, FeatureFlagsProvider} from '../../src/context/FeatureFlagsContext.jsx';
import {useFeatureFlags} from '../../src/context/useFeatureFlags.jsx';

let visibility;

function Probe() {
    return <output>{useFeatureFlags().mediaDetails ? 'on' : 'off'}</output>;
}

const shown = () => screen.getByRole('status').textContent;

const advance = (milliseconds) => act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
});

async function renderProvider() {
    render(<FeatureFlagsProvider><Probe/></FeatureFlagsProvider>);
    await advance(0);
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
});

afterEach(() => {
    cleanup();
    visibility.mockRestore();
    vi.useRealTimers();
});

describe('FeatureFlagsProvider', () => {
    it('follows the flag as it is switched on and off, without a reload', async () => {
        featureFlagService.isEnabled.mockResolvedValueOnce(false).mockResolvedValueOnce(true).mockResolvedValueOnce(false);

        await renderProvider();
        expect(featureFlagService.isEnabled).toHaveBeenCalledWith('media-details');
        expect(shown()).toBe('off');

        await advance(FLAG_POLL_MILLISECONDS);
        expect(shown()).toBe('on');

        await advance(FLAG_POLL_MILLISECONDS);
        expect(shown()).toBe('off');
    });

    it('is off until the API answers, and keeps the last answer when a refresh fails', async () => {
        featureFlagService.isEnabled.mockRejectedValueOnce(new Error('down'))
            .mockResolvedValueOnce(true)
            .mockRejectedValueOnce(new Error('down'));

        await renderProvider();
        expect(shown()).toBe('off');

        await advance(FLAG_POLL_MILLISECONDS);
        await advance(FLAG_POLL_MILLISECONDS);
        expect(featureFlagService.isEnabled).toHaveBeenCalledTimes(3);
        expect(shown()).toBe('on');
    });

    it('does not poll while the page is hidden, and refreshes when it is shown again', async () => {
        featureFlagService.isEnabled.mockResolvedValue(false);
        await renderProvider();

        visibility.mockReturnValue('hidden');
        await advance(FLAG_POLL_MILLISECONDS * 3);
        expect(featureFlagService.isEnabled).toHaveBeenCalledOnce();

        visibility.mockReturnValue('visible');
        document.dispatchEvent(new Event('visibilitychange'));
        await advance(0);
        expect(featureFlagService.isEnabled).toHaveBeenCalledTimes(2);
    });
});
