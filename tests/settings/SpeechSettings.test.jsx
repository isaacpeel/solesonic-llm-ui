import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';

vi.mock('../../src/service/UserPreferencesService.js', () => ({default: {get: vi.fn(), patch: vi.fn()}}));
vi.mock('../../src/hooks/useSpeechPlayer.js', () => ({unlockSpeechPlayer: vi.fn()}));
vi.mock('react-toastify', () => ({toast: Object.assign(vi.fn(), {error: vi.fn()})}));

import userPreferencesService from '../../src/service/UserPreferencesService.js';
import {unlockSpeechPlayer} from '../../src/hooks/useSpeechPlayer.js';
import {SpeechPreferencesProvider} from '../../src/context/SpeechPreferencesContext.jsx';
import SpeechSettings from '../../src/settings/SpeechSettings.jsx';

const toggle = () => screen.getByRole('checkbox', {name: 'Auto-speak replies'});
const slider = () => screen.getByRole('slider', {name: 'Speech speed'});

beforeEach(() => {
    vi.clearAllMocks();
    userPreferencesService.get.mockResolvedValue({});
    userPreferencesService.patch.mockResolvedValue({});
    render(<SpeechPreferencesProvider><SpeechSettings/></SpeechPreferencesProvider>);
});

afterEach(cleanup);

describe('SpeechSettings', () => {
    it('is off at 0.9 by default, from 0.5 to 1.5 in steps of 0.05', () => {
        expect(toggle().checked).toBe(false);
        expect(slider().value).toBe('0.9');
        expect([slider().min, slider().max, slider().step]).toEqual(['0.5', '1.5', '0.05']);
    });

    it('saves the toggle and unlocks playback in the same click', async () => {
        fireEvent.click(toggle());

        expect(toggle().checked).toBe(true);
        expect(unlockSpeechPlayer).toHaveBeenCalledOnce();
        expect(userPreferencesService.patch).toHaveBeenCalledWith({autoSpeak: true});
    });

    it('goes back when saving fails', async () => {
        userPreferencesService.patch.mockRejectedValue(new Error('down'));
        fireEvent.click(toggle());
        await waitFor(() => expect(toggle().checked).toBe(false));
    });

    it('changes the speed', () => {
        fireEvent.change(slider(), {target: {value: '1.15'}});
        expect(slider().value).toBe('1.15');
        expect(slider().getAttribute('aria-valuetext')).toBe('1.15 times');
    });
});
