import {describe, expect, it} from 'vitest';
import {PerspectiveCamera, Vector3} from 'three';
import {formatMm, layoutDimensions} from '../../src/model3d/dimensionLines.js';

const FRAME = {width: 512, height: 384};
const LABEL = [50, 16];
const MODELS = {plate: [60, 40, 4], tower: [40, 40, 100], bar: [200, 6, 6], cube: [30, 30, 30]};

function layoutFrom(boxSize, azimuth, elevation) {
    const camera = new PerspectiveCamera(35, FRAME.width / FRAME.height, 0.1, 10000);
    const radius = Math.hypot(...boxSize) / 2;
    camera.up.set(0, 0, 1);
    camera.position.set(
        Math.cos(elevation) * Math.sin(azimuth),
        -Math.cos(elevation) * Math.cos(azimuth),
        Math.sin(elevation),
    ).multiplyScalar(radius * 4.4);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const project = (corner) => {
        const {x, y} = new Vector3(...corner).project(camera);

        return [(x + 1) * FRAME.width / 2, (1 - y) * FRAME.height / 2];
    };

    return {project, layout: layoutDimensions({boxSize, project, labelSizes: [LABEL, LABEL, LABEL], frame: FRAME})};
}

const VIEWS = Object.entries(MODELS).flatMap(([name, boxSize]) =>
    Array.from({length: 24}, (_, turn) => turn * Math.PI / 12 + 0.03).flatMap((azimuth) =>
        [-1.2, -0.5, 0.05, 0.5, 1.2].map((elevation) => ({name, boxSize, azimuth, elevation}))));

function overlaps([firstX, firstY], [secondX, secondY]) {
    return Math.abs(firstX - secondX) < LABEL[0] && Math.abs(firstY - secondY) < LABEL[1];
}

describe('layoutDimensions', () => {
    it('keeps every line off the model from any side', () => {
        VIEWS.forEach(({boxSize, azimuth, elevation}) => {
            const {project, layout} = layoutFrom(boxSize, azimuth, elevation);
            const corners = Array.from({length: 8}, (_, index) =>
                project(boxSize.map((side, axis) => (index & (1 << axis) ? side / 2 : -side / 2))));

            layout.forEach(({line: [start], normal}) => {
                corners.forEach(([x, y]) => {
                    expect((x - start[0]) * normal[0] + (y - start[1]) * normal[1]).toBeLessThan(-10);
                });
            });
        });
    });

    it('never lets two labels overlap, and keeps them in the frame', () => {
        VIEWS.forEach(({name, boxSize, azimuth, elevation}) => {
            const labels = layoutFrom(boxSize, azimuth, elevation).layout.map(({label}) => label);
            const clashes = labels.flatMap((label, index) => labels.slice(index + 1).filter((other) => overlaps(label, other)));

            expect(clashes, `${name} ${azimuth} ${elevation}`).toEqual([]);
            labels.forEach(([x, y]) => {
                expect(x).toBeGreaterThanOrEqual(LABEL[0] / 2);
                expect(x).toBeLessThanOrEqual(FRAME.width - LABEL[0] / 2);
                expect(y).toBeGreaterThanOrEqual(LABEL[1] / 2);
                expect(y).toBeLessThanOrEqual(FRAME.height - LABEL[1] / 2);
            });
        });
    });

    it('leaves out a side that points at the viewer', () => {
        expect(layoutFrom(MODELS.plate, 0.3, 1.55).layout.map(({axis}) => axis)).toEqual([0, 1]);
        expect(layoutFrom(MODELS.cube, 0.8, 0.5).layout.map(({axis}) => axis)).toEqual([0, 1, 2]);
    });
});

describe('formatMm', () => {
    it('shows at most one decimal', () => {
        expect([60, 40.04, 5.55, 12.34].map(formatMm)).toEqual(['60', '40', '5.5', '12.3']);
    });
});
