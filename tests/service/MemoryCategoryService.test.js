import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../src/client/ApiClient.js', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
    },
}));

vi.mock('../../src/properties/ApplicationProperties', () => ({
    default: {
        memoryCategoriesUri: 'https://api.example.com/memory-categories',
    },
}));

import memoryCategoryService from '../../src/service/MemoryCategoryService.js';
import apiClient from '../../src/client/ApiClient.js';

const BASE_URI = 'https://api.example.com/memory-categories';

describe('MemoryCategoryService', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('lists categories', async () => {
        apiClient.get.mockResolvedValue([]);

        expect(await memoryCategoryService.findCategories()).toEqual([]);
        expect(apiClient.get).toHaveBeenCalledWith(BASE_URI);
    });

    it('adds, renames and merges', async () => {
        await memoryCategoryService.addCategory('tv');
        await memoryCategoryService.renameCategory('tv', 'television');
        await memoryCategoryService.mergeCategory('television', 'media');

        expect(apiClient.post.mock.calls).toEqual([
            [BASE_URI, {path: 'tv'}],
            [`${BASE_URI}/rename`, {from: 'tv', to: 'television'}],
            [`${BASE_URI}/merge`, {from: 'television', to: 'media'}],
        ]);
    });
});
