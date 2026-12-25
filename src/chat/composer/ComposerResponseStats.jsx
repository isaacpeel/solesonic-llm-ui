import {useEffect, useState} from 'react';
import {formatElapsed} from '../../util/formatElapsed.js';
import './ComposerResponseStats.css';

const AUTO_MODEL_ID = 'auto';
const TIMER_TICK_MILLIS = 100;

/* Floors rather than rounds, so the displayed figure never overstates the measured speed. */
function formatTokensPerSecond(tokensPerSecond) {
    return (Math.floor(tokensPerSecond * 10) / 10).toFixed(1);
}

/*
 * Mounted only while a reply is pending, so its clock starts with the turn. The time is measured
 * here in the browser; it is not a rate, which only the API reports.
 */
function PendingTimer() {
    const [startedAt] = useState(() => Date.now());
    const [now, setNow] = useState(startedAt);

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), TIMER_TICK_MILLIS);
        return () => clearInterval(interval);
    }, []);

    return (
        <span className="composer-response-stats-content composer-response-stats-content--pending">
            <span className="composer-response-stats-dot" aria-hidden="true"/>
            <span className="composer-response-stats-speed">{formatElapsed(now - startedAt)}</span>
        </span>
    );
}

/*
 * The newest reply's speed, as the API reported it in responseMetadata.tokensPerSecond; the UI never
 * derives a rate, and shows nothing for a reply without one. With "auto" selected the model the router picked is named first, since the picker
 * itself only says "auto". While a reply is pending a pulsing dot stands in, with pendingLabel beside
 * it when one is given and the elapsed time otherwise.
 */
function ComposerResponseStats({stats, modelPicker, pending = false, pendingLabel = null}) {
    if (pending && pendingLabel) {
        return (
            <span className="composer-response-stats" role="status">
                <span className="composer-response-stats-content">
                    <span className="composer-response-stats-dot" aria-hidden="true"/>
                    <span className="composer-response-stats-pending-label">{pendingLabel}</span>
                </span>
            </span>
        );
    }

    if (pending) {
        return (
            <span className="composer-response-stats" aria-label="Response in progress" aria-busy="true">
                <PendingTimer/>
            </span>
        );
    }

    if (!Number.isFinite(stats?.tokensPerSecond)) {
        return null;
    }

    const autoSelected = modelPicker?.displayModel?.toLowerCase() === AUTO_MODEL_ID;
    const modelName = autoSelected && stats.modelName
        ? modelPicker.labelFor?.(stats.modelName) || stats.modelName
        : null;
    const tokensPerSecond = formatTokensPerSecond(stats.tokensPerSecond);

    /* Keyed on the values, so a new reply's figures fade in. */
    return (
        <span className="composer-response-stats" aria-label="Latest response">
            <span key={`${modelName ?? ''}|${tokensPerSecond}`} className="composer-response-stats-content">
                {modelName && (
                    <>
                        <span className="composer-response-stats-model">{modelName}</span>
                        <span className="composer-response-stats-separator" aria-hidden="true"/>
                    </>
                )}
                <span className="composer-response-stats-speed">{tokensPerSecond} tok/s</span>
            </span>
        </span>
    );
}

export default ComposerResponseStats;
