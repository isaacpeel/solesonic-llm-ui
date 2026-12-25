import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {act, cleanup, render} from '@testing-library/react';

vi.mock('../../src/service/UserPreferencesService.js', () => ({default: {get: vi.fn(), patch: vi.fn()}}));
vi.mock('react-toastify', () => ({toast: Object.assign(vi.fn(), {error: vi.fn()})}));

import {toast} from 'react-toastify';
import userPreferencesService from '../../src/service/UserPreferencesService.js';
import {SpeechPreferencesProvider} from '../../src/context/SpeechPreferencesContext.jsx';
import {useSpeechPreferences} from '../../src/context/useSpeechPreferences.jsx';

let latest;

function Probe() {
    latest = useSpeechPreferences();
    return null;
}

const settle = () => act(async () => {
    await vi.advanceTimersByTimeAsync(0);
});

async function renderProvider() {
    render(<SpeechPreferencesProvider><Probe/></SpeechPreferencesProvider>);
    await settle();
}

beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    userPreferencesService.get.mockResolvedValue({autoSpeak: true, speechSpeed: 1.2});
    userPreferencesService.patch.mockResolvedValue({});
});

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('SpeechPreferencesProvider', () => {
    it('is off at 0.9 without a provider', () => {
        render(<Probe/>);
        expect(latest).toMatchObject({autoSpeak: false, speed: 0.9});
    });

    it('is off at 0.9 until the saved values arrive', async () => {
        render(<SpeechPreferencesProvider><Probe/></SpeechPreferencesProvider>);
        expect(latest).toMatchObject({autoSpeak: false, speed: 0.9});

        await settle();
        expect(latest).toMatchObject({autoSpeak: true, speed: 1.2});
        expect(userPreferencesService.get).toHaveBeenCalledOnce();
    });

    it('stays off at 0.9 when loading fails or nothing is saved', async () => {
        userPreferencesService.get.mockRejectedValueOnce(new Error('down'));
        await renderProvider();
        expect(latest).toMatchObject({autoSpeak: false, speed: 0.9});

        cleanup();
        userPreferencesService.get.mockResolvedValueOnce(null);
        await renderProvider();
        expect(latest).toMatchObject({autoSpeak: false, speed: 0.9});
    });

    it('does not let a slow load undo a change', async () => {
        let deliver;
        userPreferencesService.get.mockReturnValueOnce(new Promise((resolve) => {
            deliver = resolve;
        }));
        await renderProvider();
        act(() => latest.setSpeed(0.7));
        deliver({autoSpeak: true, speechSpeed: 1.2});
        await settle();
        expect(latest).toMatchObject({autoSpeak: true, speed: 0.7});
    });

    it('saves the toggle at once and puts it back when saving fails', async () => {
        await renderProvider();
        userPreferencesService.patch.mockRejectedValueOnce(new Error('down'));

        act(() => {
            void latest.setAutoSpeak(false);
        });
        expect(latest.autoSpeak).toBe(false);
        expect(userPreferencesService.patch).toHaveBeenCalledWith({autoSpeak: false});

        await settle();
        expect(latest.autoSpeak).toBe(true);
        expect(toast.error).toHaveBeenCalledOnce();
    });

    it('applies speed at once and saves it once per drag', async () => {
        await renderProvider();

        act(() => latest.setSpeed(1.25));
        act(() => latest.setSpeed(1.3));
        expect(latest.speed).toBe(1.3);
        expect(userPreferencesService.patch).not.toHaveBeenCalled();

        await act(async () => {
            await vi.advanceTimersByTimeAsync(500);
        });
        expect(userPreferencesService.patch).toHaveBeenCalledOnce();
        expect(userPreferencesService.patch).toHaveBeenCalledWith({speechSpeed: 1.3});
    });

    it('keeps the speed for this page when saving fails', async () => {
        await renderProvider();
        userPreferencesService.patch.mockRejectedValueOnce(new Error('down'));
        act(() => latest.setSpeed(1.3));
        await act(async () => {
            await vi.advanceTimersByTimeAsync(500);
        });
        expect(latest.speed).toBe(1.3);
        expect(toast.error).toHaveBeenCalledOnce();
    });
});
