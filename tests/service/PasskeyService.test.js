import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({
    default: {get: vi.fn()},
}));

vi.mock('../../src/service/AuthService.js', () => ({
    default: {getUserId: vi.fn()},
}));

vi.mock('../../src/properties/ApplicationProperties', () => ({
    default: {usersUri: 'https://api.example.com/users'},
}));

import passkeyService from '../../src/service/PasskeyService.js';
import apiClient from '../../src/client/ApiClient.js';
import authService from '../../src/service/AuthService.js';

describe('list', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        authService.getUserId.mockResolvedValue('user-42');
    });

    it('gets the signed-in user\'s passkeys', async () => {
        const passkeys = [{id: 'passkey-1', label: 'Phone', createdAt: '2026-12-22T00:00:00Z'}];
        apiClient.get.mockResolvedValue(passkeys);

        expect(await passkeyService.list()).toEqual(passkeys);
        expect(apiClient.get).toHaveBeenCalledWith('https://api.example.com/users/user-42/passkeys');
    });
});
