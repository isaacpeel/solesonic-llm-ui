import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

const featureFlagService = {
    isEnabled: async (name) => {
        const flag = await apiClient.get(`${config.featureFlagsUri}/${encodeURIComponent(name)}`);

        return flag?.enabled === true;
    },
};

export default featureFlagService;
