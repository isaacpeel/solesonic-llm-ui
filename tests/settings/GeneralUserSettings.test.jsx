import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';

import GeneralUserSettings from '../../src/settings/GeneralUserSettings.jsx';
import userPreferencesService from '../../src/service/UserPreferencesService.js';

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: () => ({user: {name: 'Ada Lovelace', preferred_username: 'ada'}}),
}));
vi.mock('../../src/service/UserPreferencesService.js', () => ({
    default: {get: vi.fn(), patch: vi.fn(), linkAddress: vi.fn()},
}));
vi.mock('../../src/service/AddressService.js', () => ({
    default: {get: vi.fn(), create: vi.fn(), update: vi.fn()},
}));
vi.mock('../../src/settings/AvatarPicker.jsx', () => ({default: () => null}));
vi.mock('../../src/settings/AgentSoundsSetting.jsx', () => ({default: () => null}));

const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const zoneList = () => screen.getByRole('combobox', {name: 'Timezone'});
const selectedText = () => zoneList().selectedOptions[0].textContent;

describe('GeneralUserSettings time zone', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
        userPreferencesService.patch.mockResolvedValue({});
    });

    it('says that none is saved, with this device\'s zone next', async () => {
        render(<GeneralUserSettings/>);

        await waitFor(() => expect(zoneList().disabled).toBe(false));
        expect(selectedText()).toBe('Not set');
        expect(zoneList().options[1].value).toBe(deviceZone);
        expect(zoneList().options[1].textContent).toBe(`${deviceZone} (this device)`);
        expect([...zoneList().options].filter((option) => option.value === deviceZone)).toHaveLength(1);
    });

    it('saves this device\'s zone when it is picked, and "Not set" can\'t be picked again', async () => {
        render(<GeneralUserSettings/>);
        await waitFor(() => expect(zoneList().disabled).toBe(false));

        fireEvent.change(zoneList(), {target: {value: deviceZone}});

        await waitFor(() => expect(zoneList().disabled).toBe(false));
        expect(userPreferencesService.patch).toHaveBeenCalledWith({timeZone: deviceZone});
        expect(zoneList().value).toBe(deviceZone);
        expect([...zoneList().options].some((option) => option.textContent === 'Not set' && !option.disabled)).toBe(false);
    });

    it.each(['UTC', 'US/Mountain'])('shows a saved zone the browser doesn\'t list: %s', async (timeZone) => {
        userPreferencesService.get.mockResolvedValue({timeZone});
        render(<GeneralUserSettings/>);

        await waitFor(() => expect(zoneList().value).toBe(timeZone));
    });

    it('shows no zone and can\'t be changed while the saved one is unknown', async () => {
        userPreferencesService.get.mockRejectedValue(new Error('down'));
        render(<GeneralUserSettings/>);

        expect(zoneList().disabled).toBe(true);
        await waitFor(() => expect(selectedText()).toBe('Could not load'));
        expect(zoneList().disabled).toBe(true);
    });

    it('goes back to "Not set" when saving fails', async () => {
        userPreferencesService.patch.mockRejectedValue(new Error('down'));
        render(<GeneralUserSettings/>);
        await waitFor(() => expect(zoneList().disabled).toBe(false));

        fireEvent.change(zoneList(), {target: {value: 'Asia/Tokyo'}});

        await waitFor(() => expect(selectedText()).toBe('Not set'));
        expect(zoneList().disabled).toBe(false);
    });
});
