import {getGameDetails} from '../service/GameService.js';
import {gameDetailsOf} from '../schedule/scheduleGames.js';
import useGamePolling from './useGamePolling.js';

const readDetails = async (gameId) => gameDetailsOf(await getGameDetails(gameId));

function useGameDetails(gameId, open) {
    const {latest, failed, retry} = useGamePolling(gameId, open, readDetails);

    return {details: latest, failed, retry};
}

export default useGameDetails;
