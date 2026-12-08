import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

const mediaAdminService = {
    findOwners: async () => {
        const owners = await apiClient.get(`${config.apiBaseUri}/media/admin/owners`);
        return Array.isArray(owners) ? owners : [];
    },
};

export default mediaAdminService;
