import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {act, render, screen, fireEvent} from '@testing-library/react';

const drawn = vi.hoisted(() => ({camera: null}));

vi.mock('three', async (importOriginal) => {
    const actual = await importOriginal();

    class WebGLRenderer {
        domElement = document.createElement('canvas');
        setPixelRatio() {}
        setSize() {}
        render(scene, camera) {
            drawn.camera = camera;
        }
        dispose() {}
        forceContextLoss() {}
    }

    return {...actual, WebGLRenderer};
});

import Model3dViewer from '../../src/model3d/Model3dViewer.jsx';

const TETRAHEDRON = [
    [[0, 0, 0], [0, 20, 0], [20, 0, 0]],
    [[0, 0, 0], [20, 0, 0], [0, 0, 20]],
    [[0, 0, 0], [0, 0, 20], [0, 20, 0]],
    [[20, 0, 0], [0, 20, 0], [0, 0, 20]],
];

function binaryStl(triangles) {
    const view = new DataView(new ArrayBuffer(84 + triangles.length * 50));
    view.setUint32(80, triangles.length, true);
    triangles.forEach((corners, index) => corners.flat().forEach((value, position) => {
        view.setFloat32(84 + index * 50 + 12 + position * 4, value, true);
    }));

    return view.buffer;
}

const STL = binaryStl(TETRAHEDRON);
const SIZE = [20, 20, 20];

const cameraDistance = () => drawn.camera.position.length();
const button = (name) => screen.getByRole('button', {name});
const isDisabled = (name) => button(name).getAttribute('aria-disabled') === 'true';

describe('Model3dViewer zoom', () => {
    let resize;
    let slot;

    beforeEach(() => {
        slot = document.body.appendChild(document.createElement('div'));
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        vi.spyOn(HTMLCanvasElement.prototype, 'getBoundingClientRect').mockReturnValue({left: 0, top: 0, width: 400, height: 300});
        vi.stubGlobal('ResizeObserver', class {
            constructor(callback) {
                resize = callback;
            }
            observe() {}
            disconnect() {}
        });
    });

    afterEach(() => {
        slot.remove();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('starts on the whole model and zooms in up to a limit outside the model', () => {
        render(<Model3dViewer stl={STL} label="Model" zoomSlot={slot}/>);
        const whole = cameraDistance();
        expect(isDisabled('Zoom out')).toBe(true);
        expect(isDisabled('Reset zoom')).toBe(true);
        expect(isDisabled('Zoom in')).toBe(false);

        fireEvent.click(button('Zoom in'));
        expect(cameraDistance()).toBeCloseTo(whole * 0.75);
        expect(isDisabled('Zoom out')).toBe(false);

        Array.from({length: 10}).forEach(() => fireEvent.click(button('Zoom in')));
        expect(isDisabled('Zoom in')).toBe(true);
        expect(cameraDistance()).toBeGreaterThan(Math.sqrt(300));
    });

    it('goes back to the whole model without changing the angle', () => {
        render(<Model3dViewer stl={STL} label="Model" zoomSlot={slot}/>);
        const start = drawn.camera.position.clone();

        fireEvent.click(button('Zoom in'));
        fireEvent.click(button('Zoom in'));
        fireEvent.click(button('Reset zoom'));

        expect(drawn.camera.position.distanceTo(start)).toBeLessThan(0.001);
        expect(isDisabled('Reset zoom')).toBe(true);
    });

    it('zooms with the wheel and never scrolls the page, also at the limits and over the dimensions switch', () => {
        render(<Model3dViewer stl={STL} label="Model" zoomSlot={slot}/>);
        const canvas = screen.getByRole('img').querySelector('canvas');
        const whole = cameraDistance();

        expect(fireEvent.wheel(canvas, {deltaY: 100})).toBe(false);
        expect(cameraDistance()).toBeCloseTo(whole);
        expect(fireEvent.wheel(canvas, {deltaY: -100})).toBe(false);
        expect(cameraDistance()).toBeLessThan(whole);
        expect(fireEvent.wheel(screen.getByRole('img').parentElement, {deltaY: 100})).toBe(false);
        expect(canvas.style.touchAction).toBe('none');
    });

    it('ends centred on the model after zooming in on a corner and out again', () => {
        render(<Model3dViewer stl={STL} label="Model" zoomSlot={slot}/>);
        const canvas = screen.getByRole('img').querySelector('canvas');
        const whole = cameraDistance();
        const offCentre = () => {
            const {position} = drawn.camera;
            const forward = drawn.camera.getWorldDirection(position.clone());

            return position.clone().cross(forward).length();
        };

        Array.from({length: 5}).forEach(() => fireEvent.wheel(canvas, {deltaY: -100, clientX: 300, clientY: 80}));
        expect(offCentre()).toBeGreaterThan(0.5);

        Array.from({length: 40}).forEach(() => fireEvent.wheel(canvas, {deltaY: 100, clientX: 100, clientY: 200}));
        expect(offCentre()).toBeLessThan(0.001);
        expect(cameraDistance()).toBeCloseTo(whole);
        expect(isDisabled('Reset zoom')).toBe(true);
    });

    it('keeps the zoom when the frame is resized or the dimensions are switched', () => {
        const {rerender} = render(<Model3dViewer stl={STL} label="Model" zoomSlot={slot} dimensionsMm={SIZE}/>);
        fireEvent.click(button('Zoom in'));
        fireEvent.click(button('Zoom in'));
        fireEvent.click(button('Zoom in'));
        const zoomed = cameraDistance();

        act(() => resize());
        expect(cameraDistance()).toBeCloseTo(zoomed);

        rerender(<Model3dViewer stl={STL} label="Model" zoomSlot={slot} dimensionsMm={null}/>);
        expect(cameraDistance()).toBeCloseTo(zoomed);
    });
});
