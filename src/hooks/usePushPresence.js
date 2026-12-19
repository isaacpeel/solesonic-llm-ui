import {useEffect} from 'react';
import log from 'loglevel';
import pushPresenceService from '../service/PushPresenceService.js';
import {isPageHidden, observePageHidden, observePageResumed} from '../util/pageLifecycle.js';

/* Used only until the API has said how often to report; its answer replaces it. */
const FALLBACK_HEARTBEAT_SECONDS = 15;
const RETRY_SECONDS = 5;

const newViewerId = () => crypto.randomUUID();

/**
 * Reports this page as viewing `chatId` while the page is visible, so the user is not pushed about a
 * chat they are reading, and is pushed about it as soon as they look away: the page is hidden (another
 * app, a locked screen, another tab), closed, or moves to another chat.
 *
 * Presence is the user's eyes, not the stream: a chat's stream stays open while its page sits in the
 * background, so only the page can say whether it is being looked at.
 */
export default function usePushPresence(chatId) {
    useEffect(() => {
        if (!chatId) {
            return undefined;
        }

        const viewerId = newViewerId();
        let timer = null;
        let reported = false;
        let reporting = false;
        let disposed = false;

        const schedule = (seconds) => {
            clearTimeout(timer);
            timer = setTimeout(report, seconds * 1000);
        };

        const sendLeave = () => {
            reported = false;
            pushPresenceService.leave(chatId, viewerId).catch((error) => {
                log.debug('[usePushPresence] Leave was not recorded; the viewer lapses on its own', error);
            });
        };

        const leave = () => {
            clearTimeout(timer);
            timer = null;

            // A leave sent now could reach the API before the report still on its way, which would then
            // stand until it lapsed. The report checks again once it lands and leaves then if it should.
            if (reporting) {
                return;
            }

            if (reported) {
                sendLeave();
            }
        };

        async function report() {
            if (disposed || reporting || isPageHidden()) {
                return;
            }

            reporting = true;

            try {
                const response = await pushPresenceService.view(chatId, viewerId);
                reported = true;

                if (disposed || isPageHidden()) {
                    sendLeave();
                    return;
                }

                schedule(response?.heartbeatSeconds > 0 ? response.heartbeatSeconds : FALLBACK_HEARTBEAT_SECONDS);
            } catch (error) {
                log.debug('[usePushPresence] Presence report failed; retrying', error);

                if (!disposed && !isPageHidden()) {
                    schedule(RETRY_SECONDS);
                }
            } finally {
                reporting = false;
            }
        }

        const stopObservingHidden = observePageHidden(leave);
        const stopObservingResumed = observePageResumed(report);
        window.addEventListener('pagehide', leave);

        report();

        return () => {
            disposed = true;
            stopObservingHidden();
            stopObservingResumed();
            window.removeEventListener('pagehide', leave);
            leave();
        };
    }, [chatId]);
}
