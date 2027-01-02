import {useCallback, useEffect, useState} from 'react';
import log from 'loglevel';
import {LIVE} from '../schedule/scheduleGames.js';

export const LIVE_REFRESH_MILLISECONDS = 30000;

/* `read` gets a game's id and resolves to an object with the game's `phase`. The game is read again for as long as that is live. */
function useGamePolling(gameId, active, read, {startsLive = false} = {}) {
    const [latest, setLatest] = useState(null);
    const [reads, setReads] = useState(0);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!active) {
            return undefined;
        }

        let mounted = true;
        let timer = null;
        let live = startsLive;

        const refresh = async () => {
            if (document.hidden && live) {
                timer = setTimeout(refresh, LIVE_REFRESH_MILLISECONDS);
                return;
            }

            try {
                const game = await read(gameId);

                if (!mounted) {
                    return;
                }

                setLatest(game);
                setReads((previous) => previous + 1);
                setFailed(false);
                live = game.phase === LIVE;
            } catch (caughtError) {
                if (!mounted) {
                    return;
                }

                log.warn('[useGamePolling] Could not read game', gameId, caughtError);
                setFailed(true);
            }

            if (live) {
                timer = setTimeout(refresh, LIVE_REFRESH_MILLISECONDS);
            }
        };

        refresh();

        return () => {
            mounted = false;
            clearTimeout(timer);
        };
    }, [gameId, active, read, startsLive, attempt]);

    const retry = useCallback(() => {
        setFailed(false);
        setAttempt((previous) => previous + 1);
    }, []);

    return {latest, reads, failed: failed && !latest, retry};
}

export default useGamePolling;
