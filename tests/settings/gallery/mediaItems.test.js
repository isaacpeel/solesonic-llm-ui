import {describe, it, expect} from 'vitest';

import {
    emptySource,
    hasMoreMedia,
    imageMediaItem,
    kindsForFilter,
    mediaLabel,
    sourceNeedsPage,
    takeMerged,
    videoMediaItem,
    withPage,
} from '../../../src/settings/gallery/mediaItems.js';

const image = (id, created) => imageMediaItem({imageId: id, created});
const video = (id, created) => videoMediaItem({videoId: id, created});

describe('mediaItems', () => {
    it('maps each filter to the kinds it lists', () => {
        expect(kindsForFilter('all')).toEqual(['image', 'video', 'model3d']);
        expect(kindsForFilter('images')).toEqual(['image']);
        expect(kindsForFilter('videos')).toEqual(['video']);
        expect(kindsForFilter('models')).toEqual(['model3d']);
        expect(kindsForFilter('nonsense')).toEqual(['image', 'video', 'model3d']);
    });

    it('keys items by kind so an image and a video with the same id never collide', () => {
        expect(image('x', null).key).not.toBe(video('x', null).key);
    });

    it('labels an item by name, then prompt, then kind', () => {
        expect(mediaLabel({kind: 'image', name: 'Sunset', prompt: 'p'})).toBe('Sunset');
        expect(mediaLabel({kind: 'video', prompt: 'a fox'})).toBe('a fox');
        expect(mediaLabel({kind: 'video'})).toBe('Untitled video');
        expect(mediaLabel({kind: 'image'})).toBe('Untitled image');
        expect(mediaLabel({kind: 'model3d'})).toBe('Untitled 3D model');
    });

    it('waits for a page from every source before showing anything', () => {
        const sources = {image: withPage(emptySource(), [image('i1', '2026-12-05T00:00:00Z')], 2), video: emptySource()};

        expect(sourceNeedsPage(sources.video)).toBe(true);
        expect(takeMerged(sources).emitted).toEqual([]);
    });

    it('interleaves two sources newest first, holding back what may still be outranked', () => {
        const sources = {
            image: withPage(emptySource(), [image('i1', '2026-12-05T00:00:00Z'), image('i2', '2026-12-01T00:00:00Z')], 2),
            video: withPage(emptySource(), [video('v1', '2026-12-04T00:00:00Z'), video('v2', '2026-12-03T00:00:00Z')], 2),
        };

        const {emitted, sources: remaining} = takeMerged(sources);

        expect(emitted.map((item) => item.id)).toEqual(['i1', 'v1', 'v2']);
        expect(remaining.image.buffer.map((item) => item.id)).toEqual(['i2']);
        expect(sourceNeedsPage(remaining.video)).toBe(true);
    });

    it('drains everything once every source is exhausted', () => {
        const sources = {
            image: withPage(emptySource(), [image('i1', '2026-12-01T00:00:00Z')], 1),
            video: withPage(emptySource(), [video('v1', '2026-12-04T00:00:00Z')], 1),
        };

        const {emitted, sources: remaining} = takeMerged(sources);

        expect(emitted.map((item) => item.id)).toEqual(['v1', 'i1']);
        expect(hasMoreMedia(remaining)).toBe(false);
    });

    it('treats a source with no items at all as exhausted', () => {
        const sources = {
            image: withPage(emptySource(), [], 0),
            video: withPage(emptySource(), [video('v1', '2026-12-04T00:00:00Z')], 3),
        };

        expect(takeMerged(sources).emitted.map((item) => item.id)).toEqual(['v1']);
    });
});
