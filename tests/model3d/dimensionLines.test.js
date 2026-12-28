import {describe, expect, it} from 'vitest';
import {dimensionLines, formatMm} from '../../src/model3d/dimensionLines.js';

const PLATE = [60, 40, 4];

function lengths(lines) {
    return lines.map(({segments: [[start, end]]}) => Math.hypot(...start.map((value, axis) => end[axis] - value)));
}

describe('dimensionLines', () => {
    it.each([
        ['front right', {x: 1, y: -1, z: 1}, 1, -1],
        ['front left', {x: -1, y: -1, z: 1}, -1, -1],
        ['back right', {x: 1, y: 1, z: 1}, 1, 1],
        ['back left', {x: -1, y: 1, z: -1}, -1, 1],
    ])('keeps the lines outside the model on the side facing the camera: %s', (_, camera, sideX, sideY) => {
        const lines = dimensionLines(PLATE, camera);
        const [width, depth, height] = lines.map(({labelPosition}) => labelPosition);

        expect(lengths(lines)).toEqual([60, 40, 4]);
        expect(width[1] * sideY).toBeGreaterThan(20);
        expect(depth[0] * sideX).toBeGreaterThan(30);
        expect(height[0] * -sideX).toBeGreaterThan(30);
        expect(height[1]).toBe(20 * sideY);
    });

    it('places every line when seen from straight above', () => {
        const lines = dimensionLines(PLATE, {x: 0, y: 0, z: 100});

        expect(lengths(lines)).toEqual([60, 40, 4]);
        expect(lines.flatMap(({segments}) => segments.flat(2)).every(Number.isFinite)).toBe(true);
    });
});

describe('formatMm', () => {
    it('shows at most one decimal', () => {
        expect([60, 40.04, 5.55, 12.34].map(formatMm)).toEqual(['60', '40', '5.5', '12.3']);
    });
});
