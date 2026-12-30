import {useCallback, useEffect, useRef, useState} from 'react';
import {useChatTurn} from '../context/useChatTurn.jsx';
import {isPageHidden, observePageHidden, observePageResumed} from '../util/pageLifecycle.js';
import {observeReconnected} from '../connection/connectionStatus.js';
import {CURRENT_BUILD_ID, fetchLatestBuildId} from './buildVersion.js';

export const CHECK_INTERVAL_MILLISECONDS = 60 * 1000;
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
 * with a draft in the composer. Someone looking at the page is offered the reload instead. The build reloaded for is remembered per tab, so a reload that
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
    const [newBuildFound, setNewBuildFound] = useState(false);

    useEffect(() => {
        busyRef.current = turnInProgress || elicitationOpen;
    }, [turnInProgress, elicitationOpen]);

    const reloadNow = useCallback(() => {
        writeReloadedForBuildId(newBuildIdRef.current);
        reload();
    }, [reload]);

    const reloadIfSafe = useCallback(() => {
        const newBuildId = newBuildIdRef.current;

        if (!newBuildId || busyRef.current || getMessageTextRef?.current?.()) {
            return;
        }

        reloadNow();
    }, [getMessageTextRef, reloadNow]);

    const check = useCallback(async ({resumed = false} = {}) => {
        const latestBuildId = await fetchBuildId();

        if (!latestBuildId || latestBuildId === currentBuildId || latestBuildId === readReloadedForBuildId()) {
            return;
        }

        newBuildIdRef.current = latestBuildId;
        setNewBuildFound(true);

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
        const stopObservingReconnected = observeReconnected(() => {
            void check();
        });
        const checkNow = () => {
            void check();
        };

        window.addEventListener('vite:preloadError', checkNow);

        return () => {
            clearInterval(intervalId);
            stopObservingResumed();
            stopObservingHidden();
            stopObservingReconnected();
            window.removeEventListener('vite:preloadError', checkNow);
        };
    }, [currentBuildId, check, checkIntervalMilliseconds, reloadIfSafe]);

    useEffect(() => {
        if (isPageHidden()) {
            reloadIfSafe();
        }
    }, [turnInProgress, elicitationOpen, reloadIfSafe]);

    return {updateReady: newBuildFound && !turnInProgress && !elicitationOpen, reloadNow};
}

export default useReloadOnNewBuild;
