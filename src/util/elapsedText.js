export function elapsedText(startedIso) {
    const started = startedIso ? Date.parse(startedIso) : NaN;

    if (!Number.isFinite(started)) {
        return null;
    }

    const minutes = Math.max(0, Math.floor((Date.now() - started) / 60000));

    return minutes < 1 ? 'started just now' : `started ${minutes} min ago`;
}

export function clockTime(iso) {
    const time = iso ? new Date(iso) : null;

    return time && !Number.isNaN(time.getTime())
        ? time.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})
        : null;
}

export function durationText(startedIso, finishedIso) {
    const milliseconds = Date.parse(finishedIso ?? '') - Date.parse(startedIso ?? '');

    if (!Number.isFinite(milliseconds) || milliseconds < 0) {
        return null;
    }

    return milliseconds < 60000 ? 'took less than a minute' : `took ${Math.round(milliseconds / 60000)} min`;
}

export function stageDuration(startedIso, finishedIso, running) {
    const started = Date.parse(startedIso ?? '');
    const finished = running ? Date.now() : Date.parse(finishedIso ?? '');

    if (!Number.isFinite(started) || !Number.isFinite(finished)) {
        return null;
    }

    const seconds = Math.max(0, Math.round((finished - started) / 1000));

    return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}
