import config from '../properties/ApplicationProperties';
import authService from '../service/AuthService.js';

export const PROBE_INTERVAL_MILLISECONDS = 2000;

const GATEWAY_STATUSES = new Set([502, 503, 504]);

let reconnecting = false;
let probeTimer = null;
let probing = false;
const listeners = new Set();

function setReconnecting(value) {
    if (reconnecting === value) {
        return;
    }

    reconnecting = value;
    listeners.forEach((listener) => listener());
}

/* The API answers its own errors as JSON, so a gateway status without JSON came from nginx: nothing is behind it. */
export function isGatewayOutage(response) {
    return GATEWAY_STATUSES.has(response?.status)
        && !(response.headers?.get?.('content-type') || '').includes('application/json');
}

function scheduleProbe() {
    clearTimeout(probeTimer);
    probeTimer = setTimeout(probe, PROBE_INTERVAL_MILLISECONDS);
}

async function isApiAnswering() {
    try {
        const token = await authService.getAccessToken();
        const response = await fetch(config.featureFlagsUri, {
            cache: 'no-store',
            headers: token ? {Authorization: `Bearer ${token}`} : {},
        });

        return !isGatewayOutage(response);
    } catch {
        return false;
    }
}

async function probe() {
    probeTimer = null;
    probing = true;

    const answering = await isApiAnswering();

    probing = false;
    setReconnecting(!answering);

    if (!answering) {
        scheduleProbe();
    }
}

export function reportOutage() {
    if (!probing && probeTimer === null) {
        scheduleProbe();
    }
}

export function isReconnecting() {
    return reconnecting;
}

export function observeConnection(listener) {
    listeners.add(listener);

    return () => listeners.delete(listener);
}

export function observeReconnected(callback) {
    return observeConnection(() => {
        if (!reconnecting) {
            callback();
        }
    });
}

export async function apiFetch(uri, init) {
    try {
        const response = await fetch(uri, init);

        if (isGatewayOutage(response)) {
            reportOutage();
        }

        return response;
    } catch (caughtError) {
        if (caughtError?.name !== 'AbortError' && !init?.signal?.aborted) {
            reportOutage();
        }

        throw caughtError;
    }
}
