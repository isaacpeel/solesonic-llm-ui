import {useCallback, useEffect, useState} from 'react';
import log from 'loglevel';
import {getGameDetails} from '../service/GameService.js';
import {gameDetailsOf, LIVE} from '../schedule/scheduleGames.js';

export const LIVE_REFRESH_MILLISECONDS = 30000;

function useGameDetails(gameId, open) {
    const [details, setDetails] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        let active = true;
        let timer = null;
        let live = false;

        const read = async () => {
            if (document.hidden && live) {
                timer = setTimeout(read, LIVE_REFRESH_MILLISECONDS);
                return;
            }

            try {
                const latest = gameDetailsOf(await getGameDetails(gameId));

                if (!active) {
                    return;
                }

                setDetails(latest);
                setFailed(false);
                live = latest.phase === LIVE;
            } catch (caughtError) {
                if (!active) {
                    return;
                }

                log.warn('[useGameDetails] Could not read game', gameId, caughtError);
                setFailed(true);
            }

            if (live) {
                timer = setTimeout(read, LIVE_REFRESH_MILLISECONDS);
            }
        };

        read();

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [gameId, open, attempt]);

    const retry = useCallback(() => {
        setFailed(false);
        setAttempt((previous) => previous + 1);
    }, []);

    return {details, failed: failed && !details, retry};
}

export default useGameDetails;
