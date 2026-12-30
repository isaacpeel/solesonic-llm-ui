import apiClient, {buildUrl} from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

const githubAuthService = {
    authUri: async () => apiClient.get(`${config.githubUri}/auth/uri`),
    authCallback: async (code, state) => apiClient.get(buildUrl(`${config.githubUri}/auth/callback`, {code, state})),
    connection: async () => apiClient.get(`${config.githubUri}/auth/connection`),
    revoke: async () => apiClient.post(`${config.githubUri}/auth/revoke`),
};

export default githubAuthService;
