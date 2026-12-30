import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({
    default: {get: vi.fn(), post: vi.fn()},
    buildUrl: (uri, params) => `${uri}?${new URLSearchParams(params)}`,
}));

vi.mock('../../src/properties/ApplicationProperties', () => ({
    default: {githubUri: 'https://api.example.com/github'},
}));

import githubAuthService from '../../src/service/GithubAuthService.js';
import apiClient from '../../src/client/ApiClient.js';

beforeEach(() => {
    vi.clearAllMocks();
    apiClient.get.mockResolvedValue('answer');
    apiClient.post.mockResolvedValue(null);
});

describe('GithubAuthService', () => {
    it('reads the consent link and the connection', async () => {
        expect(await githubAuthService.authUri()).toBe('answer');
        expect(apiClient.get).toHaveBeenLastCalledWith('https://api.example.com/github/auth/uri');

        expect(await githubAuthService.connection()).toBe('answer');
        expect(apiClient.get).toHaveBeenLastCalledWith('https://api.example.com/github/auth/connection');
    });

    it('sends the code and the state to the callback', async () => {
        await githubAuthService.authCallback('abc123', 'state-1');

        expect(apiClient.get).toHaveBeenCalledWith('https://api.example.com/github/auth/callback?code=abc123&state=state-1');
    });

    it('revokes', async () => {
        await githubAuthService.revoke();

        expect(apiClient.post).toHaveBeenCalledWith('https://api.example.com/github/auth/revoke');
    });
});
