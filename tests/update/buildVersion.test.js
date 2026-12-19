import {describe, it, expect, vi} from 'vitest';
import {fetchLatestBuildId, VERSION_URL} from '../../src/update/buildVersion.js';

function respond(body, ok = true) {
    return vi.fn().mockResolvedValue({ok, json: () => Promise.resolve(body)});
}

describe('fetchLatestBuildId', () => {
    it('reads the build id without using the cache or sending credentials', async () => {
        const fetchImpl = respond({buildId: 'build-2'});

        await expect(fetchLatestBuildId(fetchImpl)).resolves.toBe('build-2');
        expect(fetchImpl).toHaveBeenCalledWith(VERSION_URL, {cache: 'no-store', credentials: 'omit'});
    });

    it.each([
        ['a failed response', respond({buildId: 'build-2'}, false)],
        ['a body without a build id', respond({})],
        ['an empty build id', respond({buildId: ''})],
        ['a network error', vi.fn().mockRejectedValue(new Error('offline'))],
    ])('returns null for %s', async (description, fetchImpl) => {
        await expect(fetchLatestBuildId(fetchImpl)).resolves.toBeNull();
    });
});
