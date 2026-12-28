export const CLOCK_URL = '/__clock';
export const OFFSET_ATTRIBUTE = 'browser.clock_offset_ms';
export const UNCERTAINTY_ATTRIBUTE = 'browser.clock_offset_uncertainty_ms';

const SAMPLES = 5;
const RESYNC_INTERVAL_MS = 10 * 60 * 1000;
const MAX_OFFSET_MS = 24 * 60 * 60 * 1000;

async function sample(fetchImpl, now, url) {
    const sentAt = now();
    const response = await fetchImpl(url, {cache: 'no-store', credentials: 'omit'});
    const body = await response.text();
    const receivedAt = now();
    const serverSeconds = Number.parseFloat(body);
    if (!response.ok || !Number.isFinite(serverSeconds)) {
        return null;
    }
    return {offsetMs: serverSeconds * 1000 - (sentAt + receivedAt) / 2, rttMs: receivedAt - sentAt};
}

export async function measureClockOffset({fetchImpl = fetch, now = Date.now, url = CLOCK_URL, samples = SAMPLES} = {}) {
    let best = null;
    for (let i = 0; i < samples; i++) {
        const result = await sample(fetchImpl, now, url).catch(() => null);
        if (result && (!best || result.rttMs < best.rttMs)) {
            best = result;
        }
    }
    if (!best || Math.abs(best.offsetMs) > MAX_OFFSET_MS) {
        return null;
    }
    return {offsetMs: Math.round(best.offsetMs), uncertaintyMs: Math.ceil(best.rttMs / 2)};
}

export function offsetAttributes(measurement) {
    return {
        [OFFSET_ATTRIBUTE]: String(measurement.offsetMs),
        [UNCERTAINTY_ATTRIBUTE]: String(measurement.uncertaintyMs),
    };
}

export function startClockSync(client, {measure = measureClockOffset, doc = globalThis.document, setIntervalImpl = setInterval} = {}) {
    let running = false;
    const sync = async () => {
        if (running) {
            return;
        }
        running = true;
        try {
            const measurement = await measure().catch(() => null);
            if (measurement) {
                client.setGlobalAttributes(offsetAttributes(measurement));
            }
        } catch {
            return;
        } finally {
            running = false;
        }
    };
    void sync();
    setIntervalImpl(sync, RESYNC_INTERVAL_MS);
    doc?.addEventListener?.('visibilitychange', () => {
        if (doc.visibilityState === 'visible') {
            void sync();
        }
    });
    return sync;
}
