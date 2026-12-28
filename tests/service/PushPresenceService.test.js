import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({
    default: {put: vi.fn(), delete: vi.fn()},
}));

vi.mock('../../src/properties/ApplicationProperties', () => ({
    default: {usersUri: 'https://api.test/izzybot/users'},
}));

vi.mock('../../src/service/AuthService.js', () => ({
    default: {getUserId: vi.fn()},
}));

import pushPresenceService from '../../src/service/PushPresenceService.js';
import apiClient from '../../src/client/ApiClient.js';
import authService from '../../src/service/AuthService.js';

const VIEWER_URI = 'https://api.test/izzybot/users/user-1/push-presence/chat-1/viewers/viewer-1';

describe('PushPresenceService', () => {
    beforeEach(() => {
        authService.getUserId.mockResolvedValue('user-1');
        apiClient.put.mockReset().mockResolvedValue({heartbeatSeconds: 15});
        apiClient.delete.mockReset().mockResolvedValue(null);
    });

    it('reports the viewer under the signed-in user and returns the heartbeat', async () => {
        await expect(pushPresenceService.view('chat-1', 'viewer-1')).resolves.toEqual({heartbeatSeconds: 15});
        expect(apiClient.put).toHaveBeenCalledWith(VIEWER_URI);
    });

    it('leaves with keepalive, so it is sent even as the page goes away', async () => {
        await pushPresenceService.leave('chat-1', 'viewer-1');
        expect(apiClient.delete).toHaveBeenCalledWith(VIEWER_URI, {keepalive: true});
    });
});
