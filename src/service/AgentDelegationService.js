import apiClient from '../client/ApiClient.js';
import config from "../properties/ApplicationProperties";

function delegationUri(agent) {
    return `${config.agentDelegationsUri}/${encodeURIComponent(agent)}`;
}

const agentDelegationService = {
    list: async () => {
        return await apiClient.get(config.agentDelegationsUri);
    },

    grant: async (agent) => {
        return await apiClient.put(delegationUri(agent), {});
    },

    revoke: async (agent) => {
        return await apiClient.delete(delegationUri(agent));
    },
};

export default agentDelegationService;
