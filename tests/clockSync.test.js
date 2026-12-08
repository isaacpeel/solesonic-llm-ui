import {describe, expect, it, vi} from 'vitest';
import {measureClockOffset, OFFSET_ATTRIBUTE, startClockSync, UNCERTAINTY_ATTRIBUTE} from '../src/clockSync.js';

const response = (body, ok = true) => ({ok, text: async () => body});

function fakeServer(serverAheadMs, rtts) {
    let clock = 1_000_000;
    let call = 0;
    const now = () => clock;
    const fetchImpl = vi.fn(async () => {
        const rtt = rtts[call++ % rtts.length];
        clock += rtt / 2;
        const serverSeconds = (clock + serverAheadMs) / 1000;
        clock += rtt / 2;
        return response(String(serverSeconds));
    });
    return {now, fetchImpl};
}

describe('measureClockOffset', () => {
    it('finds a device clock running ahead of the server', async () => {
        const {now, fetchImpl} = fakeServer(-1250, [40, 10, 80]);
        const measurement = await measureClockOffset({fetchImpl, now, samples: 3});
        expect(measurement).toEqual({offsetMs: -1250, uncertaintyMs: 5});
    });

    it('keeps the sample with the shortest round trip', async () => {
        let clock = 0;
        const answers = [{rtt: 200, server: '10.300'}, {rtt: 20, server: '10.530'}];
        let call = 0;
        const fetchImpl = async () => {
            const {rtt, server} = answers[call++];
            clock += rtt;
            return response(server);
        };
        const now = () => clock;
        const measurement = await measureClockOffset({fetchImpl, now, samples: 2});
        expect(measurement.offsetMs).toBe(10530 - 210);
        expect(measurement.uncertaintyMs).toBe(10);
    });

    it('gives up when the server cannot answer', async () => {
        const failing = vi.fn(async () => { throw new Error('offline'); });
        expect(await measureClockOffset({fetchImpl: failing, samples: 2})).toBeNull();
        expect(await measureClockOffset({fetchImpl: async () => response('<html>'), samples: 1})).toBeNull();
        expect(await measureClockOffset({fetchImpl: async () => response('1.0', false), samples: 1})).toBeNull();
    });

    it('rejects an absurd offset', async () => {
        const fetchImpl = async () => response('1');
        expect(await measureClockOffset({fetchImpl, now: () => 3 * 86_400_000, samples: 1})).toBeNull();
    });
});

describe('startClockSync', () => {
    it('publishes the offset as global span attributes and resyncs when the tab is shown', async () => {
        const client = {setGlobalAttributes: vi.fn()};
        const measure = vi.fn(async () => ({offsetMs: -1250, uncertaintyMs: 12}));
        const listeners = {};
        const doc = {visibilityState: 'visible', addEventListener: (type, fn) => { listeners[type] = fn; }};
        const setIntervalImpl = vi.fn();

        const sync = startClockSync(client, {measure, doc, setIntervalImpl});
        await vi.waitFor(() => expect(client.setGlobalAttributes).toHaveBeenCalledOnce());
        expect(client.setGlobalAttributes).toHaveBeenCalledWith({[OFFSET_ATTRIBUTE]: '-1250', [UNCERTAINTY_ATTRIBUTE]: '12'});
        expect(setIntervalImpl).toHaveBeenCalledWith(sync, 600_000);

        listeners.visibilitychange();
        await vi.waitFor(() => expect(measure).toHaveBeenCalledTimes(2));
    });

    it('leaves the attributes alone when measuring fails', async () => {
        const client = {setGlobalAttributes: vi.fn()};
        await startClockSync(client, {measure: async () => null, doc: null, setIntervalImpl: () => {}})();
        await startClockSync(client, {measure: async () => { throw new Error('x'); }, doc: null, setIntervalImpl: () => {}})();
        expect(client.setGlobalAttributes).not.toHaveBeenCalled();
    });
});
