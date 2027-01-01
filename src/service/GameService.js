import apiClient from '../client/ApiClient.js';
import config from '../properties/ApplicationProperties';

export function getGameDetails(gameId) {
    return apiClient.get(`${config.gamesUri}/nba/${encodeURIComponent(gameId)}`);
}
