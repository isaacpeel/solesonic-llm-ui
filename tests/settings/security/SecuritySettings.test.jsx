import {render, screen, fireEvent, waitFor, within} from '@testing-library/react';
import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: vi.fn(),
}));

vi.mock('../../../src/service/PasskeyService.js', () => ({
    default: {list: vi.fn()},
}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {error: vi.fn()}),
}));

vi.mock('loglevel', () => ({
    default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()},
}));

import SecuritySettings from '../../../src/settings/security/SecuritySettings.jsx';
import {useKeycloak} from '../../../src/providers/KeycloakProvider.jsx';
import passkeyService from '../../../src/service/PasskeyService.js';
import {toast} from 'react-toastify';

const PHONE = {id: 'passkey-1', label: 'Phone', createdAt: '2026-12-22T12:00:00Z'};
const LAPTOP = {id: 'passkey-2', label: 'Laptop', createdAt: '2026-12-21T12:00:00Z'};

let addPasskey;
let removePasskey;
let clearLastAction;

const mockKeycloak = (lastAction = null) => {
    useKeycloak.mockReturnValue({addPasskey, removePasskey, clearLastAction, lastAction});
};

describe('SecuritySettings', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        addPasskey = vi.fn().mockResolvedValue(undefined);
        removePasskey = vi.fn().mockResolvedValue(undefined);
        clearLastAction = vi.fn();
        mockKeycloak();
        passkeyService.list.mockResolvedValue([]);
    });

    it('lists each passkey with its name and the date it was added', async () => {
        passkeyService.list.mockResolvedValue([PHONE, LAPTOP]);

        render(<SecuritySettings/>);

        const phone = await screen.findByTestId('passkey-passkey-1');
        expect(within(phone).getByText('Phone')).toBeTruthy();
        expect(within(phone).getByText(`Added ${new Date(PHONE.createdAt).toLocaleDateString()}`)).toBeTruthy();
        expect(screen.getByText('Laptop')).toBeTruthy();
    });

    it('shows that it is loading, then that there are none', async () => {
        render(<SecuritySettings/>);

        expect(screen.getByText('Loading your passkeys…')).toBeTruthy();
        expect(await screen.findByText('You have no passkeys yet.')).toBeTruthy();
    });

    it('says the list could not be loaded, and still lets the user add one', async () => {
        passkeyService.list.mockRejectedValue(new Error('down'));

        render(<SecuritySettings/>);

        expect(await screen.findByText('Could not load your passkeys right now.')).toBeTruthy();
        expect(screen.queryByText('You have no passkeys yet.')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Add a passkey'}));
        expect(addPasskey).toHaveBeenCalledTimes(1);
    });

    it('explains that the password keeps working', () => {
        render(<SecuritySettings/>);

        expect(screen.getByText(/Your password keeps working/)).toBeTruthy();
    });

    it('removes the passkey on the chosen row', async () => {
        passkeyService.list.mockResolvedValue([PHONE, LAPTOP]);

        render(<SecuritySettings/>);

        fireEvent.click(await screen.findByRole('button', {name: 'Remove Laptop'}));
        expect(removePasskey).toHaveBeenCalledWith('passkey-2');
    });

    it('disables the buttons while the browser is leaving for Keycloak', async () => {
        addPasskey.mockReturnValue(new Promise(() => {}));
        passkeyService.list.mockResolvedValue([PHONE]);

        render(<SecuritySettings/>);

        const removeButton = await screen.findByRole('button', {name: 'Remove Phone'});
        const addButton = screen.getByRole('button', {name: 'Add a passkey'});
        fireEvent.click(addButton);

        expect(addButton.disabled).toBe(true);
        expect(removeButton.disabled).toBe(true);
    });

    it('enables the buttons again when the user comes back with the Back button', async () => {
        addPasskey.mockReturnValue(new Promise(() => {}));

        render(<SecuritySettings/>);

        const addButton = screen.getByRole('button', {name: 'Add a passkey'});
        fireEvent.click(addButton);
        expect(addButton.disabled).toBe(true);

        fireEvent(window, new Event('pageshow'));
        expect(addButton.disabled).toBe(false);
    });

    it('recovers when Keycloak cannot be opened', async () => {
        addPasskey.mockRejectedValue(new Error('blocked'));

        render(<SecuritySettings/>);

        const addButton = screen.getByRole('button', {name: 'Add a passkey'});
        fireEvent.click(addButton);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not open the sign-in page. Please try again.'));
        expect(addButton.disabled).toBe(false);
    });

    it.each([
        ['webauthn-register-passwordless', 'success', 'Passkey added'],
        ['webauthn-register-passwordless', 'cancelled', 'No passkey was added'],
        ['delete_credential', 'success', 'Passkey removed'],
        ['delete_credential:passkey-1', 'success', 'Passkey removed'],
        ['delete_credential', 'cancelled', 'The passkey was not removed'],
    ])('reports %s %s', async (action, status, message) => {
        mockKeycloak({action, status});

        render(<SecuritySettings/>);

        await waitFor(() => expect(toast).toHaveBeenCalledWith(message, expect.anything()));
        expect(clearLastAction).toHaveBeenCalled();
    });

    it.each([
        ['webauthn-register-passwordless', 'Could not add the passkey. Please try again.'],
        ['delete_credential', 'Could not remove the passkey. Please try again.'],
    ])('reports a failed %s', async (action, message) => {
        mockKeycloak({action, status: 'error'});

        render(<SecuritySettings/>);

        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(message, expect.anything()));
        expect(clearLastAction).toHaveBeenCalled();
    });

    it('leaves the result of an unrelated action alone', async () => {
        mockKeycloak({action: 'UPDATE_PASSWORD', status: 'success'});

        render(<SecuritySettings/>);

        await screen.findByText('You have no passkeys yet.');
        expect(toast).not.toHaveBeenCalled();
        expect(clearLastAction).not.toHaveBeenCalled();
    });
});
