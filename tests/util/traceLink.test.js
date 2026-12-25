import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {traceUrlFor} from '../../src/util/traceLink.js';

const TRACE_ID = '0f62dc07eedbceba0def93c375d32671';
const TIMESTAMP = '2026-12-25T12:00:00Z';
const HOUR = 3_600_000;
const AT = Date.parse(TIMESTAMP);

describe('traceUrlFor', () => {
    beforeEach(() => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', 'https://logs.example.com');
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it('opens the trace in its source, an hour either side of the reply', () => {
        expect(traceUrlFor({type: 'ASSISTANT', traceId: TRACE_ID, timestamp: TIMESTAMP}))
            .toBe(`https://logs.example.com/trace/${TRACE_ID}?source=Traces&from=${AT - HOUR}&to=${AT + HOUR}`);
    });

    it('uses the time of the failure for a failed turn', () => {
        expect(traceUrlFor({type: 'ERROR', traceId: TRACE_ID, occurredAt: TIMESTAMP, timestamp: '2026-12-25T18:00:00Z'}))
            .toContain(`from=${AT - HOUR}&to=${AT + HOUR}`);
    });

    it('ignores a trailing slash on the setting', () => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', 'https://logs.example.com/');

        expect(traceUrlFor({traceId: TRACE_ID})).toBe(`https://logs.example.com/trace/${TRACE_ID}?source=Traces`);
    });

    it.each([undefined, null, '', 'not a time'])('leaves the range out for the timestamp %s', (timestamp) => {
        expect(traceUrlFor({traceId: TRACE_ID, timestamp})).toBe(`https://logs.example.com/trace/${TRACE_ID}?source=Traces`);
    });

    it.each([undefined, null, '', 'abc', TRACE_ID.toUpperCase(), `${TRACE_ID}0`, `${TRACE_ID.slice(1)}/`, 42])('has no address for the trace id %s', (traceId) => {
        expect(traceUrlFor({traceId, timestamp: TIMESTAMP})).toBeNull();
    });

    it.each(['', '  '])('has no address when the setting is "%s"', (setting) => {
        vi.stubEnv('VITE_HYPERDX_APP_URL', setting);

        expect(traceUrlFor({traceId: TRACE_ID, timestamp: TIMESTAMP})).toBeNull();
    });
});
