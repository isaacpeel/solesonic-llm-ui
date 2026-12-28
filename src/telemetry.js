import HyperDX from '@hyperdx/browser';
import {CLOCK_URL, startClockSync} from './clockSync.js';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The browser never holds the HyperDX ingestion key: the host nginx in front of the OTLP
// endpoint sets the authorization header itself. The SDK still refuses to start without a
// non-empty apiKey, so it gets this fixed, non-secret placeholder (nginx overwrites it).
export const PLACEHOLDER_API_KEY = 'nginx-injected';

const originOf = (url) => {
    try {
        return new URL(url).origin;
    } catch {
        return null;
    }
};

export function telemetryConfig(env) {
    const url = env.VITE_HYPERDX_URL;
    if (!url) {
        return null;
    }
    const apiOrigin = originOf(env.VITE_API_BASE_URI);
    return {
        url,
        apiKey: PLACEHOLDER_API_KEY,
        service: 'llm-ui',
        tracePropagationTargets: apiOrigin ? [new RegExp(`^${escapeRegExp(apiOrigin)}(?:[/?#]|$)`)] : [],
        ignoreUrls: [new RegExp(`^${escapeRegExp(CLOCK_URL)}(?:[?#]|$)`), new RegExp(`//[^/]+${escapeRegExp(CLOCK_URL)}(?:[?#]|$)`)],
        consoleCapture: true,
        advancedNetworkCapture: false,
        maskAllInputs: true,
        maskAllText: true,
        disableIntercom: true,
        otelResourceAttributes: {'deployment.environment.name': env.MODE === 'production' ? 'prod' : env.MODE},
    };
}

export const TELEMETRY_TOKEN_COOKIE = 'otlp_token';

const MAX_TOKEN_LENGTH = 3800;

export function telemetryCookiePath(env, pageOrigin) {
    const url = env.VITE_HYPERDX_URL;
    if (!url || !pageOrigin) {
        return null;
    }
    let parsed;
    try {
        parsed = new URL(url, pageOrigin);
    } catch {
        return null;
    }
    if (parsed.origin !== pageOrigin || /[;,\s]/.test(parsed.pathname)) {
        return null;
    }
    return parsed.pathname.endsWith('/') ? parsed.pathname : `${parsed.pathname}/`;
}

export function shareTokenWithTelemetry(token, expiresAtSeconds, env = import.meta.env, doc = globalThis.document, now = Date.now) {
    const path = telemetryCookiePath(env, doc?.location?.origin);
    if (!path) {
        return false;
    }
    const maxAge = token ? Math.floor((expiresAtSeconds ?? 0) - now() / 1000) : 0;
    const share = maxAge > 0 && token.length <= MAX_TOKEN_LENGTH;
    doc.cookie = `${TELEMETRY_TOKEN_COOKIE}=${share ? token : ''}; Path=${path}; Max-Age=${share ? maxAge : 0}; Secure; SameSite=Strict`;
    return share;
}

export function initTelemetry(env = import.meta.env, client = HyperDX, clockSync = startClockSync) {
    const config = telemetryConfig(env);
    if (!config) {
        return false;
    }
    try {
        client.init(config);
    } catch {
        return false;
    }
    try {
        clockSync(client);
    } catch {
        return true;
    }
    return true;
}
