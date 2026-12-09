import apiClient from '../client/ApiClient.js';
import authService from './AuthService.js';
import config from "../properties/ApplicationProperties";

/**
 * The avatar itself is stored by Keycloak (its native `picture` attribute); the API only validates
 * the upload and forwards it. The UI reads the result back through userinfo (`user.picture`), so
 * there is no "get avatar" call here.
 */
const userAvatarService = {
    set: async (avatar) => {
        const userId = await authService.getUserId();
        return await apiClient.put(`${config.usersUri}/${userId}/avatar`, {avatar});
    },
    frame: async (image, {signal} = {}) => {
        const userId = await authService.getUserId();
        return await apiClient.post(`${config.usersUri}/${userId}/avatar/framing`, {image}, {signal});
    },
    remove: async () => {
        const userId = await authService.getUserId();
        return await apiClient.delete(`${config.usersUri}/${userId}/avatar`);
    },
};

export default userAvatarService;