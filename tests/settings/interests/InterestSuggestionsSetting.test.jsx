import {render, screen, fireEvent, waitFor} from '@testing-library/react';
import {describe, it, vi, expect, beforeEach} from 'vitest';

vi.mock('../../../src/service/UserPreferencesService.js', () => ({
    default: {
        get: vi.fn(),
        patch: vi.fn(),
    },
}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {error: vi.fn()}),
}));

import InterestSuggestionsSetting from '../../../src/settings/interests/InterestSuggestionsSetting.jsx';
import userPreferencesService from '../../../src/service/UserPreferencesService.js';
import {toast} from 'react-toastify';

const toggle = () => screen.getByRole('checkbox', {name: 'Suggest interests during chats'});

beforeEach(() => {
    vi.clearAllMocks();
    userPreferencesService.get.mockResolvedValue({timeZone: 'UTC'});
    userPreferencesService.patch.mockResolvedValue({});
});

describe('InterestSuggestionsSetting', () => {
    it('is on unless the user turned it off', async () => {
        render(<InterestSuggestionsSetting/>);

        await waitFor(() => expect(toggle().checked).toBe(true));
    });

    it('turning it off patches only that preference', async () => {
        userPreferencesService.get.mockResolvedValue({interestSuggestionsInChat: true});
        render(<InterestSuggestionsSetting/>);
        await waitFor(() => expect(toggle().checked).toBe(true));

        fireEvent.click(toggle());

        await waitFor(() => expect(userPreferencesService.patch).toHaveBeenCalledWith({interestSuggestionsInChat: false}));
        expect(toggle().checked).toBe(false);
    });

    it('a failed save puts the toggle back and says so', async () => {
        userPreferencesService.get.mockResolvedValue({interestSuggestionsInChat: false});
        userPreferencesService.patch.mockRejectedValue(new Error('offline'));
        render(<InterestSuggestionsSetting/>);
        await waitFor(() => expect(toggle().checked).toBe(false));

        fireEvent.click(toggle());

        await waitFor(() => expect(toast.error).toHaveBeenCalled());
        expect(toggle().checked).toBe(false);
    });
});
