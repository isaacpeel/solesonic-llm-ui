import {getBoxScore} from '../service/GameService.js';
import {LIVE, phaseOf} from '../schedule/scheduleGames.js';
import useGamePolling from './useGamePolling.js';

const readBoxScore = async (gameId) => {
    const boxScore = await getBoxScore(gameId);

    return {phase: phaseOf(boxScore?.state), boxScore};
};

/* A card's own content, kept up to date while its game is on. `changing` is false for the first read, which can bring a card that is days old up to date. */
function useLiveBoxScore(content) {
    const isOn = phaseOf(content?.state) === LIVE && typeof content.id === 'string' && content.id.length > 0;
    const {latest, reads} = useGamePolling(content?.id, isOn, readBoxScore, {startsLive: true});

    if (!latest?.boxScore) {
        return {content, changing: false};
    }

    const {away, home, ...game} = latest.boxScore;

    return {
        content: {...content, ...game, away: {...content.away, ...away}, home: {...content.home, ...home}},
        changing: reads > 1,
    };
}

export default useLiveBoxScore;
