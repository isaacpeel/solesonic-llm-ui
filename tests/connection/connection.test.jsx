import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, screen} from '@testing-library/react';

vi.mock('../../src/service/AuthService.js', () => ({default: {getAccessToken: vi.fn().mockResolvedValue('token')}}));

const nginxError = () => new Response('<html>', {status: 502, headers: {'content-type': 'text/html'}});
const answer = (status = 200) => new Response('{}', {status, headers: {'content-type': 'application/json'}});

describe('connection to the API', () => {
    let connection;
    let ConnectionBanner;

    beforeEach(async () => {
        vi.useFakeTimers();
        vi.resetModules();
        globalThis.fetch = vi.fn();
        connection = await import('../../src/connection/connectionStatus.js');
        ConnectionBanner = (await import('../../src/connection/ConnectionBanner.jsx')).default;
        render(<ConnectionBanner/>);
    });

    afterEach(() => vi.useRealTimers());

    const wait = () => act(() => vi.advanceTimersByTimeAsync(connection.PROBE_INTERVAL_MILLISECONDS));

    it.each([
        ['nginx has nothing behind it', () => Promise.resolve(nginxError())],
        ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ])('says it is reconnecting while %s, and stops when the API answers', async (_, outage) => {
        const reconnected = vi.fn();
        connection.observeReconnected(reconnected);
        fetch.mockImplementation(outage);

        await connection.apiFetch('/chats').catch(() => {});
        expect(screen.queryByRole('status')).toBeNull();

        await wait();
        expect(screen.getByRole('status').textContent).toContain('Reconnecting…');

        fetch.mockImplementation(() => Promise.resolve(answer()));
        await wait();
        expect(screen.queryByRole('status')).toBeNull();
        expect(reconnected).toHaveBeenCalledTimes(1);

        const requests = fetch.mock.calls.length;
        await wait();
        expect(fetch).toHaveBeenCalledTimes(requests);
    });

    it('stays quiet about one failed request when the API answers the next', async () => {
        fetch.mockResolvedValueOnce(nginxError()).mockResolvedValue(answer());

        await connection.apiFetch('/chats');
        await wait();

        expect(screen.queryByRole('status')).toBeNull();
    });

    it("doesn't mistake the API's own errors or a cancelled request for an outage", async () => {
        fetch.mockResolvedValueOnce(answer(503)).mockRejectedValueOnce(new DOMException('stop', 'AbortError'));

        await connection.apiFetch('/videos');
        await connection.apiFetch('/chats').catch(() => {});
        await wait();

        expect(fetch).toHaveBeenCalledTimes(2);
    });
});
