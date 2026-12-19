import apiClient from '../client/ApiClient.js';
import authService from './AuthService.js';
import config from '../properties/ApplicationProperties';

/*
 * Tells the API this page is showing a chat to the user, which holds back pushes about that chat
 * while it does. The API answers each report with how soon to report again.
 */
const viewerUri = async (chatId, viewerId) => {
    const userId = await authService.getUserId();

    return `${config.usersUri}/${encodeURIComponent(userId)}/push-presence/${encodeURIComponent(chatId)}/viewers/${encodeURIComponent(viewerId)}`;
};

const pushPresenceService = {
    view: async (chatId, viewerId) => apiClient.put(await viewerUri(chatId, viewerId)),
    leave: async (chatId, viewerId) => apiClient.delete(await viewerUri(chatId, viewerId), {keepalive: true}),
};

export default pushPresenceService;
