/* A pending turn's running time: tenths of a second, floored, then minutes and seconds from a minute on. */
export function formatElapsed(elapsedMillis) {
    const seconds = Math.max(0, elapsedMillis) / 1000;

    if (seconds < 60) {
        return `${(Math.floor(seconds * 10) / 10).toFixed(1)}s`;
    }

    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}m ${String(wholeSeconds % 60).padStart(2, '0')}s`;
}
