import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

vi.mock('../../src/service/ImageGenerationService.js', () => ({
    default: {fetchGeneratedImageBlob: vi.fn(), fetchGeneratedImageBlobAdmin: vi.fn()},
}));

import imageGenerationService from '../../src/service/ImageGenerationService.js';
import {
    acquireAdminGeneratedImageObjectUrl,
    acquireGeneratedImageObjectUrl,
    clearGeneratedImageObjectUrlCache,
} from '../../src/util/generatedImageObjectUrlCache.js';

beforeEach(() => {
    globalThis.URL.createObjectURL = vi.fn((blob) => `blob:${blob.name}`);
    globalThis.URL.revokeObjectURL = vi.fn();
    imageGenerationService.fetchGeneratedImageBlob.mockResolvedValue({name: 'own'});
    imageGenerationService.fetchGeneratedImageBlobAdmin.mockResolvedValue({name: 'admin'});
});

afterEach(() => {
    clearGeneratedImageObjectUrlCache();
    vi.clearAllMocks();
});

describe('generatedImageObjectUrlCache', () => {
    it('keeps admin reads apart from the caller\'s own', async () => {
        await expect(acquireAdminGeneratedImageObjectUrl('image-1')).resolves.toBe('blob:admin');
        await expect(acquireGeneratedImageObjectUrl('image-1')).resolves.toBe('blob:own');
    });

    it('clears both caches', async () => {
        await acquireAdminGeneratedImageObjectUrl('image-1');
        await acquireGeneratedImageObjectUrl('image-1');

        clearGeneratedImageObjectUrlCache();

        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:admin');
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:own');
    });
});
