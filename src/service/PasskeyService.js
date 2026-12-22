import apiClient from '../client/ApiClient.js';
import authService from './AuthService.js';
import config from "../properties/ApplicationProperties";

const passkeyService = {
    list: async () => {
        const userId = await authService.getUserId();
        return await apiClient.get(`${config.usersUri}/${userId}/passkeys`);
    },
};

export default passkeyService;
