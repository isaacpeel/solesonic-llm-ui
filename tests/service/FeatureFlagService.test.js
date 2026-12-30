import {beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({default: {get: vi.fn()}}));
vi.mock('../../src/properties/ApplicationProperties', () => ({
    default: {featureFlagsUri: 'https://api.example.com/feature-flags'},
}));

import apiClient from '../../src/client/ApiClient.js';
import featureFlagService from '../../src/service/FeatureFlagService.js';

beforeEach(() => {
    vi.clearAllMocks();
});

describe('FeatureFlagService', () => {
    it.each([
        [{name: 'media-details', enabled: true}, true],
        [{name: 'media-details', enabled: false}, false],
        [null, false],
    ])('reads a flag by name: %o', async (answer, expected) => {
        apiClient.get.mockResolvedValue(answer);

        expect(await featureFlagService.isEnabled('media-details')).toBe(expected);
        expect(apiClient.get).toHaveBeenCalledWith('https://api.example.com/feature-flags/media-details');
    });
});
