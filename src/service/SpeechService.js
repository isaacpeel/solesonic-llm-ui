import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

const speechService = {
    synthesize: async (text, {signal} = {}) => {
        return await apiClient.post(config.speechUri, {text}, {responseType: 'blob', signal});
    },
};

export default speechService;
