import {useCallback, useEffect, useRef} from 'react';
import {useChatTurn} from '../context/useChatTurn.jsx';
import {isPageHidden, observePageHidden, observePageResumed} from '../util/pageLifecycle.js';
import {CURRENT_BUILD_ID, fetchLatestBuildId} from './buildVersion.js';

export const CHECK_INTERVAL_MILLISECONDS = 5 * 60 * 1000;
export const RELOADED_FOR_BUILD_KEY = 'reloadedForBuildId';

function readReloadedForBuildId() {
    try {
        return sessionStorage.getItem(RELOADED_FOR_BUILD_KEY);
    } catch {
        return null;
    }
}

function writeReloadedForBuildId(buildId) {
    try {
        sessionStorage.setItem(RELOADED_FOR_BUILD_KEY, buildId);
    } catch {
        return;
    }
}

const reloadPage = () => window.location.reload();

/*
 * Reloads onto a newly deployed build only when the user cannot see or lose anything: while the
 * page is hidden, or the moment it is resumed, and never during a turn, an open elicitation or
 * with a draft in the composer. The build reloaded for is remembered per tab, so a reload that
 * still lands on the old bundle is not repeated.
 */
function useReloadOnNewBuild({
    currentBuildId = CURRENT_BUILD_ID,
    fetchBuildId = fetchLatestBuildId,
    reload = reloadPage,
    checkIntervalMilliseconds = CHECK_INTERVAL_MILLISECONDS,
} = {}) {
    const chatTurn = useChatTurn();
    const turnInProgress = Boolean(chatTurn?.turnInProgress);
    const elicitationOpen = Boolean(chatTurn?.activeElicitation);
    const getMessageTextRef = chatTurn?.getMessageTextRef;

    const busyRef = useRef(false);
    const newBuildIdRef = useRef(null);

    useEffect(() => {
        busyRef.current = turnInProgress || elicitationOpen;
    }, [turnInProgress, elicitationOpen]);

    const reloadIfSafe = useCallback(() => {
        const newBuildId = newBuildIdRef.current;

        if (!newBuildId || busyRef.current || getMessageTextRef?.current?.()) {
            return;
        }

        writeReloadedForBuildId(newBuildId);
        reload();
    }, [getMessageTextRef, reload]);

    const check = useCallback(async ({resumed = false} = {}) => {
        const latestBuildId = await fetchBuildId();

        if (!latestBuildId || latestBuildId === currentBuildId || latestBuildId === readReloadedForBuildId()) {
            return;
        }

        newBuildIdRef.current = latestBuildId;

        if (resumed || isPageHidden()) {
            reloadIfSafe();
        }
    }, [currentBuildId, fetchBuildId, reloadIfSafe]);

    useEffect(() => {
        if (!currentBuildId) {
            return;
        }

        const intervalId = setInterval(() => {
            void check();
        }, checkIntervalMilliseconds);
        const stopObservingResumed = observePageResumed(() => {
            void check({resumed: true});
        });
        const stopObservingHidden = observePageHidden(reloadIfSafe);

        return () => {
            clearInterval(intervalId);
            stopObservingResumed();
            stopObservingHidden();
        };
    }, [currentBuildId, check, checkIntervalMilliseconds, reloadIfSafe]);

    useEffect(() => {
        if (isPageHidden()) {
            reloadIfSafe();
        }
    }, [turnInProgress, elicitationOpen, reloadIfSafe]);
}

export default useReloadOnNewBuild;
