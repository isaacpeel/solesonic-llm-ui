import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../../src/service/AtlassianAuthService.js', () => ({default: {authUri: vi.fn()}}));

vi.mock('../../../src/service/GoogleAuthService.js', () => ({
    default: {authUri: vi.fn(), profile: vi.fn(), revoke: vi.fn()},
}));

vi.mock('../../../src/service/GithubAuthService.js', () => ({
    default: {authUri: vi.fn(), connection: vi.fn(), revoke: vi.fn()},
}));

vi.mock('../../../src/service/UserPreferencesService.js', () => ({default: {get: vi.fn()}}));

vi.mock('../../../src/settings/connections/ConnectedAgents.jsx', () => ({default: () => null}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {error: vi.fn()}),
    ToastContainer: () => null,
    Bounce: {},
}));

vi.mock('loglevel', () => ({default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()}}));

import {toast} from 'react-toastify';
import atlassianAuthService from '../../../src/service/AtlassianAuthService.js';
import githubAuthService from '../../../src/service/GithubAuthService.js';
import googleAuthService from '../../../src/service/GoogleAuthService.js';
import userPreferencesService from '../../../src/service/UserPreferencesService.js';
import ConnectionsSettings from '../../../src/settings/connections/ConnectionsSettings.jsx';

const card = (name) => within(screen.getByText(name).closest('.connections-card'));

const failure = (status) => Object.assign(new Error('no'), {status});

beforeEach(() => {
    vi.clearAllMocks();
    window.location.hash = '';
    atlassianAuthService.authUri.mockResolvedValue({uri: '#atlassian-consent'});
    googleAuthService.authUri.mockResolvedValue({uri: '#google-consent'});
    googleAuthService.profile.mockResolvedValue({emailAddress: 'someone@example.com'});
    googleAuthService.revoke.mockResolvedValue(null);
    githubAuthService.authUri.mockResolvedValue({uri: '#github-consent'});
    githubAuthService.connection.mockResolvedValue({connected: false, login: null});
    githubAuthService.revoke.mockResolvedValue(null);
    userPreferencesService.get.mockResolvedValue({atlassianAuthentication: false, googleAuthentication: false});
});

describe('ConnectionsSettings', () => {
    it('shows the connected GitHub login', async () => {
        githubAuthService.connection.mockResolvedValue({connected: true, login: 'octocat'});

        render(<ConnectionsSettings/>);

        expect(await card('GitHub').findByText('Connected as octocat')).toBeTruthy();
        expect(card('GitHub').getByRole('button', {name: 'Disconnect'})).toBeTruthy();
        expect(card('Google').getByText('Not connected')).toBeTruthy();
    });

    it('asks for the GitHub link only when Connect is clicked', async () => {
        render(<ConnectionsSettings/>);

        await waitFor(() => expect(githubAuthService.connection).toHaveBeenCalled());
        expect(card('GitHub').getByText('Not connected')).toBeTruthy();
        expect(githubAuthService.authUri).not.toHaveBeenCalled();

        fireEvent.click(card('GitHub').getByRole('button', {name: 'Connect'}));

        await waitFor(() => expect(window.location.hash).toBe('#github-consent'));
        expect(githubAuthService.authUri).toHaveBeenCalledTimes(1);
    });

    it('says so when the GitHub link cannot be made', async () => {
        githubAuthService.authUri.mockRejectedValue(failure(500));

        render(<ConnectionsSettings/>);
        fireEvent.click(card('GitHub').getByRole('button', {name: 'Connect'}));

        await waitFor(() => expect(toast.error)
            .toHaveBeenCalledWith('Could not start the GitHub connection. Please try again.'));
        expect(window.location.hash).toBe('');
    });

    it('asks to reconnect when GitHub no longer accepts the token, and still offers Disconnect', async () => {
        githubAuthService.connection.mockRejectedValue(failure(400));

        render(<ConnectionsSettings/>);

        expect(await card('GitHub').findByText('GitHub access is no longer valid. Reconnect your GitHub account.')).toBeTruthy();
        expect(card('GitHub').getByRole('button', {name: 'Reconnect'})).toBeTruthy();
        expect(card('GitHub').getByRole('button', {name: 'Disconnect'})).toBeTruthy();
    });

    it('does not claim a state it could not check, and leaves the other cards alone', async () => {
        githubAuthService.connection.mockRejectedValue(failure(503));
        userPreferencesService.get.mockResolvedValue({googleAuthentication: true});

        render(<ConnectionsSettings/>);

        expect(await card('GitHub').findByText('Could not check your GitHub connection right now.')).toBeTruthy();
        expect(card('GitHub').queryByText('Not connected')).toBeNull();
        expect(card('GitHub').queryByText('Connected')).toBeNull();
        expect(await card('Google').findByText('Connected as someone@example.com')).toBeTruthy();
    });

    it('disconnects GitHub only after it is confirmed', async () => {
        githubAuthService.connection.mockResolvedValueOnce({connected: true, login: 'octocat'});

        render(<ConnectionsSettings/>);
        fireEvent.click(await card('GitHub').findByRole('button', {name: 'Disconnect'}));

        const confirmation = within(document.querySelector('.connections-confirm'));
        expect(confirmation.getByText(/revokes access at GitHub/)).toBeTruthy();
        expect(githubAuthService.revoke).not.toHaveBeenCalled();

        fireEvent.click(confirmation.getByRole('button', {name: 'Disconnect'}));

        expect(await card('GitHub').findByText('Not connected')).toBeTruthy();
        expect(githubAuthService.revoke).toHaveBeenCalledTimes(1);
        expect(googleAuthService.revoke).not.toHaveBeenCalled();
        expect(toast).toHaveBeenCalledWith('GitHub account disconnected');
        expect(card('GitHub').queryByText('Connected as octocat')).toBeNull();
        expect(document.querySelector('.connections-confirm')).toBeNull();
    });

    it('keeps the connection and asks to try again when the disconnect fails', async () => {
        githubAuthService.connection.mockResolvedValue({connected: true, login: 'octocat'});
        githubAuthService.revoke.mockRejectedValue(failure(503));

        render(<ConnectionsSettings/>);
        fireEvent.click(await card('GitHub').findByRole('button', {name: 'Disconnect'}));
        fireEvent.click(within(document.querySelector('.connections-confirm')).getByRole('button', {name: 'Disconnect'}));

        await waitFor(() => expect(toast.error)
            .toHaveBeenCalledWith('Could not disconnect your GitHub account. Please try again.'));
        expect(card('GitHub').getByText('Connected as octocat')).toBeTruthy();
    });

    it('still connects and disconnects Google as before', async () => {
        userPreferencesService.get.mockResolvedValueOnce({googleAuthentication: true});

        render(<ConnectionsSettings/>);

        expect(await card('Google').findByText('Connected as someone@example.com')).toBeTruthy();
        fireEvent.click(card('Google').getByRole('button', {name: 'Disconnect'}));
        const confirmation = within(document.querySelector('.connections-confirm'));
        expect(confirmation.getByText(/Gmail, Calendar or Tasks on your behalf/)).toBeTruthy();
        fireEvent.click(confirmation.getByRole('button', {name: 'Disconnect'}));

        expect(await card('Google').findByText('Not connected')).toBeTruthy();
        expect(googleAuthService.revoke).toHaveBeenCalledTimes(1);
        expect(githubAuthService.revoke).not.toHaveBeenCalled();
        expect(toast).toHaveBeenCalledWith('Google account disconnected');

        fireEvent.click(card('Google').getByRole('button', {name: 'Connect'}));
        await waitFor(() => expect(window.location.hash).toBe('#google-consent'));
    });
});
