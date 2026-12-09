import {useEffect, useRef, useState} from 'react';
import log from 'loglevel';
import {getVideoMetadata, isVideoPending} from '../service/VideoGenerationService.js';

export const FAST_POLL_MILLISECONDS = 2000;
export const SLOW_POLL_MILLISECONDS = 5000;
export const SLOW_AFTER_MILLISECONDS = 120000;

/**
 * Follows a video until it ends. A pending video's status is polled every 2 s, slowing to 5 s
 * after two minutes, so its progress bar moves; polling stops once it is completed or failed, or when the component goes away.
 * A newer reference passed in (the side-channel `video` event, a reload) replaces the polled one.
 */
function useVideoStatus(video) {
    const [current, setCurrent] = useState(video);
    const startedAtRef = useRef(Date.now());

    /*
     * Keyed on the reference's values, not its identity: a caller that builds a new object each render
     * must not reset the polled state every time.
     */
    const incomingKey = `${video?.videoId}|${video?.status}|${video?.progress}|${video?.progressMessage}|${video?.errorCode}`;

    useEffect(() => {
        setCurrent(video);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incomingKey]);

    const videoId = current?.videoId;
    const pending = isVideoPending(current);

    useEffect(() => {
        if (!videoId || !pending) {
            return undefined;
        }

        let active = true;
        let timer = null;

        const schedule = () => {
            const elapsed = Date.now() - startedAtRef.current;
            const delay = elapsed > SLOW_AFTER_MILLISECONDS ? SLOW_POLL_MILLISECONDS : FAST_POLL_MILLISECONDS;

            timer = setTimeout(poll, delay);
        };

        const poll = async () => {
            try {
                const latest = await getVideoMetadata(videoId);

                if (!active) {
                    return;
                }

                setCurrent((previous) => ({...previous, ...latest}));

                if (isVideoPending(latest)) {
                    schedule();
                }
            } catch (caughtError) {
                if (!active) {
                    return;
                }

                log.warn('[useVideoStatus] Could not read the status of video', videoId, caughtError);
                schedule();
            }
        };

        schedule();

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [videoId, pending]);

    return current;
}

export default useVideoStatus;
