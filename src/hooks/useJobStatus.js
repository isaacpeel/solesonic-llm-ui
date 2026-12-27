import {useEffect, useRef, useState} from 'react';
import log from 'loglevel';

export const FAST_POLL_MILLISECONDS = 2000;
export const SLOW_POLL_MILLISECONDS = 5000;
export const SLOW_AFTER_MILLISECONDS = 120000;

/**
 * Follows something that takes minutes to make until it ends. While it is pending its status is polled every 2 s, slowing
 * to 5 s after two minutes, so its progress bar moves; polling stops once it has ended, or when the component goes away.
 * A newer reference passed in (the side-channel event, a reload) replaces the polled one.
 */
function useJobStatus(job, {idField, isPending, fetchStatus}) {
    const [current, setCurrent] = useState(job);
    const startedAtRef = useRef(Date.now());

    /*
     * Keyed on the reference's values, not its identity: a caller that builds a new object each render
     * must not reset the polled state every time.
     */
    const incomingKey = `${job?.[idField]}|${job?.status}|${job?.progress}|${job?.progressMessage}|${job?.errorCode}`;

    useEffect(() => {
        setCurrent(job);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [incomingKey]);

    const jobId = current?.[idField];
    const pending = isPending(current);

    useEffect(() => {
        if (!jobId || !pending) {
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
                const latest = await fetchStatus(jobId);

                if (!active) {
                    return;
                }

                setCurrent((previous) => ({...previous, ...latest}));

                if (isPending(latest)) {
                    schedule();
                }
            } catch (caughtError) {
                if (!active) {
                    return;
                }

                log.warn('[useJobStatus] Could not read the status of', jobId, caughtError);
                schedule();
            }
        };

        schedule();

        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [jobId, pending, isPending, fetchStatus]);

    return current;
}

export default useJobStatus;
