import {describe, it, expect} from 'vitest';
import {centerCropSource, avatarDataUrlFromFile, AVATAR_SIZE_PX, MAX_AVATAR_DATA_URL_LENGTH, isAcceptedAvatarFile, squareCropSource, paddedLayout, framingInOriginal} from '../../src/util/avatarImage.js';

describe('centerCropSource', () => {
    it('crops a square image to itself', () => {
        expect(centerCropSource(500, 500)).toEqual({sourceX: 0, sourceY: 0, sourceSize: 500});
    });

    it('crops the sides off a landscape image', () => {
        expect(centerCropSource(800, 400)).toEqual({sourceX: 200, sourceY: 0, sourceSize: 400});
    });

    it('crops the top and bottom off a portrait image', () => {
        expect(centerCropSource(400, 800)).toEqual({sourceX: 0, sourceY: 200, sourceSize: 400});
    });
});

describe('avatarDataUrlFromFile', () => {
    it('rejects anything that is not png, jpeg or webp', async () => {
        await expect(avatarDataUrlFromFile({type: 'image/gif', size: 1000}))
            .rejects.toThrow('Choose a png, jpeg or webp image');
        await expect(avatarDataUrlFromFile({type: 'image/svg+xml', size: 1000}))
            .rejects.toThrow('Choose a png, jpeg or webp image');
        await expect(avatarDataUrlFromFile(null))
            .rejects.toThrow('Choose a png, jpeg or webp image');
    });
});

describe('avatar limits', () => {
    it('keeps the client cap under the server base64 cap', () => {
        // The server rejects more than 136_136 base64 characters; the client stops earlier so a
        // well-behaved upload never earns a 413.
        expect(MAX_AVATAR_DATA_URL_LENGTH).toBeLessThan(136_136);
        expect(AVATAR_SIZE_PX).toBe(256);
    });
});

describe('isAcceptedAvatarFile', () => {
    it('accepts png, jpeg and webp only', () => {
        expect(isAcceptedAvatarFile({type: 'image/png'})).toBe(true);
        expect(isAcceptedAvatarFile({type: 'image/jpeg'})).toBe(true);
        expect(isAcceptedAvatarFile({type: 'image/webp'})).toBe(true);
        expect(isAcceptedAvatarFile({type: 'image/gif'})).toBe(false);
        expect(isAcceptedAvatarFile(null)).toBe(false);
    });
});

describe('paddedLayout', () => {
    it('fits a portrait photo into the 1000px square with even side padding', () => {
        expect(paddedLayout(3000, 4000)).toEqual({size: 1000, width: 750, height: 1000, offsetX: 125, offsetY: 0});
    });

    it('fits a landscape photo with even top and bottom padding', () => {
        expect(paddedLayout(4000, 2000)).toEqual({size: 1000, width: 1000, height: 500, offsetX: 0, offsetY: 250});
    });
});

describe('framingInOriginal', () => {
    it('maps a face box in the padded square back to fractions of the original photo', () => {
        const layout = paddedLayout(3000, 4000);
        const face = framingInOriginal({x: 0.5, y: 0.2, width: 0.15, height: 0.2}, layout);

        expect(face.x).toBeCloseTo((500 - 125) / 750);
        expect(face.y).toBeCloseTo(0.2);
        expect(face.width).toBeCloseTo(150 / 750);
        expect(face.height).toBeCloseTo(0.2);
    });

    it('clamps a box that reaches into the padding', () => {
        const face = framingInOriginal({x: 0.05, y: 0.1, width: 0.2, height: 0.2}, paddedLayout(3000, 4000));

        expect(face.x).toBe(0);
        expect(face.x + face.width).toBeCloseTo(125 / 750);
    });
});

describe('squareCropSource', () => {
    it('centers the face horizontally and puts it a little above the middle', () => {
        const source = squareCropSource(3000, 4000, {x: 0.4, y: 0.3, width: 0.2, height: 0.15});

        expect(source.sourceSize).toBeCloseTo(600 * 2.6);
        expect(source.sourceX + source.sourceSize / 2).toBeCloseTo(1500);
        expect(source.sourceY + source.sourceSize * 0.42).toBeCloseTo(1200 + 300);
    });

    it('frames the face of an off-center selfie, not the middle of the photo', () => {
        const source = squareCropSource(3000, 4000, {x: 0.6, y: 0.1, width: 0.2, height: 0.12});

        expect(source.sourceX + source.sourceSize / 2).toBeCloseTo(2100);
        expect(source.sourceSize).toBeLessThan(3000);
    });

    it('keeps the square inside the photo when the face is near an edge', () => {
        const source = squareCropSource(3000, 4000, {x: 0.85, y: 0.0, width: 0.15, height: 0.1});

        expect(source.sourceX + source.sourceSize).toBeLessThanOrEqual(3000);
        expect(source.sourceY).toBe(0);
    });

    it('never asks for more than the photo has', () => {
        const source = squareCropSource(3000, 4000, {x: 0.1, y: 0.1, width: 0.8, height: 0.6});

        expect(source.sourceSize).toBe(3000);
        expect(source.sourceX).toBe(0);
    });
});
