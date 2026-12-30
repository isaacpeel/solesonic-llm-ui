export function elapsedText(startedIso) {
    const started = startedIso ? Date.parse(startedIso) : NaN;

    if (!Number.isFinite(started)) {
        return null;
    }

    const minutes = Math.max(0, Math.floor((Date.now() - started) / 60000));

    return minutes < 1 ? 'started just now' : `started ${minutes} min ago`;
}

export function finishedText(finishedIso) {
    const finished = finishedIso ? new Date(finishedIso) : null;

    return finished && !Number.isNaN(finished.getTime())
        ? `finished ${finished.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}`
        : null;
}

export function durationText(startedIso, finishedIso) {
    const milliseconds = Date.parse(finishedIso ?? '') - Date.parse(startedIso ?? '');

    if (!Number.isFinite(milliseconds) || milliseconds < 0) {
        return null;
    }

    return milliseconds < 60000 ? 'took less than a minute' : `took ${Math.round(milliseconds / 60000)} min`;
}
