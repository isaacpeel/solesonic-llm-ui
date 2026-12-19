import {describe, expect, it, vi} from 'vitest';
import {
    initTelemetry,
    PLACEHOLDER_API_KEY,
    shareTokenWithTelemetry,
    telemetryConfig,
    telemetryCookiePath,
} from '../src/telemetry.js';

const env = {
    VITE_HYPERDX_URL: 'https://izzy-bot.example/otlp',
    VITE_API_BASE_URI: 'https://api.izzy-bot.example/izzybot',
    MODE: 'production',
};

describe('telemetry', () => {
    it('does nothing unless the HyperDX URL is set', () => {
        const client = {init: vi.fn()};
        expect(initTelemetry({}, client)).toBe(false);
        expect(initTelemetry({VITE_HYPERDX_URL: ''}, client)).toBe(false);
        expect(client.init).not.toHaveBeenCalled();
    });

    it('never sends a real ingestion key, even when one is in the env', () => {
        const config = telemetryConfig({...env, VITE_HYPERDX_API_KEY: 'leaked-key'});
        expect(config.apiKey).toBe(PLACEHOLDER_API_KEY);
        expect(JSON.stringify(config)).not.toContain('leaked-key');
    });

    it('masks every text and input and captures no network bodies', () => {
        const config = telemetryConfig(env);
        expect(config.maskAllText).toBe(true);
        expect(config.maskAllInputs).toBe(true);
        expect(config.advancedNetworkCapture).toBe(false);
        expect(config.service).toBe('llm-ui');
        expect(config.otelResourceAttributes['deployment.environment.name']).toBe('prod');
    });

    it('propagates the trace only to the API origin', () => {
        const [target] = telemetryConfig(env).tracePropagationTargets;
        expect(target.test('https://api.izzy-bot.example/izzybot/chats')).toBe(true);
        expect(target.test('https://auth.izzy-bot.example/realms/x')).toBe(false);
        expect(target.test('https://api.izzy-bot.example.attacker.test/')).toBe(false);
    });

    it('initialises the client once configured and survives a failing client', () => {
        const client = {init: vi.fn()};
        const clockSync = vi.fn();
        expect(initTelemetry(env, client, clockSync)).toBe(true);
        expect(client.init).toHaveBeenCalledOnce();
        expect(clockSync).toHaveBeenCalledWith(client);
        expect(initTelemetry(env, {init: () => { throw new Error('blocked'); }}, clockSync)).toBe(false);
        expect(clockSync).toHaveBeenCalledOnce();
    });

    it('keeps telemetry on when the clock sync cannot start', () => {
        expect(initTelemetry(env, {init: vi.fn()}, () => { throw new Error('no fetch'); })).toBe(true);
    });

    it('sends no span and no traceparent for the clock probe', () => {
        const ignored = telemetryConfig(env).ignoreUrls;
        expect(ignored.some((pattern) => pattern.test('/__clock'))).toBe(true);
        expect(ignored.some((pattern) => pattern.test('https://izzy-bot.example/__clock'))).toBe(true);
        expect(ignored.some((pattern) => pattern.test('https://api.izzy-bot.example/izzybot/chats'))).toBe(false);
    });
});

describe('telemetry token cookie', () => {
    const origin = 'https://izzy-bot.example';
    const now = () => 1_000_000_000_000;
    const page = () => ({location: {origin}, cookie: undefined});

    it('scopes the cookie to the same-origin OTLP path', () => {
        expect(telemetryCookiePath(env, origin)).toBe('/otlp/');
        expect(telemetryCookiePath({VITE_HYPERDX_URL: 'https://izzy-bot.example/otlp/'}, origin)).toBe('/otlp/');
    });

    it('sets no cookie when telemetry is off or goes to another origin', () => {
        expect(telemetryCookiePath({}, origin)).toBeNull();
        expect(telemetryCookiePath(env, 'http://localhost:3000')).toBeNull();
        const doc = page();
        expect(shareTokenWithTelemetry('a.b.c', 1_000_000_300, {}, doc, now)).toBe(false);
        expect(doc.cookie).toBeUndefined();
    });

    it('sets the token for as long as it is valid, strict same-site and secure', () => {
        const doc = page();
        expect(shareTokenWithTelemetry('a.b.c', 1_000_000_300, env, doc, now)).toBe(true);
        expect(doc.cookie).toBe('otlp_token=a.b.c; Path=/otlp/; Max-Age=300; Secure; SameSite=Strict');
    });

    it('clears the cookie on logout, for an expired token and for one too big for a cookie', () => {
        const cleared = 'otlp_token=; Path=/otlp/; Max-Age=0; Secure; SameSite=Strict';
        for (const [token, exp] of [[null, undefined], ['a.b.c', 999_999_999], ['x'.repeat(3801), 1_000_000_300]]) {
            const doc = page();
            expect(shareTokenWithTelemetry(token, exp, env, doc, now)).toBe(false);
            expect(doc.cookie).toBe(cleared);
        }
    });
});
