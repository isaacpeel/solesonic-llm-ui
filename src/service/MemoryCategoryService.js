import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

const memoryCategoryService = {
    findCategories: async () => {
        return await apiClient.get(config.memoryCategoriesUri);
    },

    addCategory: async (path) => {
        return await apiClient.post(config.memoryCategoriesUri, {path});
    },

    renameCategory: async (from, to) => {
        return await apiClient.post(`${config.memoryCategoriesUri}/rename`, {from, to});
    },

    mergeCategory: async (from, to) => {
        return await apiClient.post(`${config.memoryCategoriesUri}/merge`, {from, to});
    },
};

export default memoryCategoryService;
