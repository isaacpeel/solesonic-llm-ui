import apiClient from '../client/ApiClient.js';
import authService from './AuthService.js';
import config from '../properties/ApplicationProperties';

export const ACTION_KINDS = {
    REMINDER: 'REMINDER',
    PROMPT: 'PROMPT',
};

export const ACTION_STATUSES = {
    ACTIVE: 'ACTIVE',
    PAUSED: 'PAUSED',
};

export const ACTION_REPEATS = [
    {value: 'ONCE', label: 'Once'},
    {value: 'DAILY', label: 'Every day'},
    {value: 'WEEKDAYS', label: 'Every weekday'},
    {value: 'WEEKLY', label: 'Every week'},
    {value: 'MONTHLY', label: 'Every month'},
];

const actionsUri = async () => `${config.usersUri}/${encodeURIComponent(await authService.getUserId())}/scheduled-actions`;

const actionUri = async (actionId) => `${await actionsUri()}/${encodeURIComponent(actionId)}`;

const scheduledActionService = {
    getActions: async () => {
        return await apiClient.get(await actionsUri());
    },

    updateAction: async (actionId, changes) => {
        return await apiClient.patch(await actionUri(actionId), changes);
    },

    deleteAction: async (actionId) => {
        return await apiClient.delete(await actionUri(actionId));
    },
};

export default scheduledActionService;
