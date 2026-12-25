const TRACE_ID_PATTERN = /^[0-9a-f]{32}$/;
const TRACE_SOURCE = 'Traces';
const RANGE_MARGIN_MILLISECONDS = 60 * 60 * 1000;

export function traceUrlFor(message) {
    const appUrl = import.meta.env.VITE_HYPERDX_APP_URL?.trim().replace(/\/+$/, '');
    const traceId = message?.traceId;

    if (!appUrl || typeof traceId !== 'string' || !TRACE_ID_PATTERN.test(traceId)) {
        return null;
    }

    const query = new URLSearchParams({source: TRACE_SOURCE});
    const time = Date.parse(message.occurredAt ?? message.timestamp);

    if (!Number.isNaN(time)) {
        query.set('from', String(time - RANGE_MARGIN_MILLISECONDS));
        query.set('to', String(time + RANGE_MARGIN_MILLISECONDS));
    }

    return `${appUrl}/trace/${traceId}?${query}`;
}
