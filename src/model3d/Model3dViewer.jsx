import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {ArrowPathIcon, ArrowsPointingOutIcon} from '@heroicons/react/20/solid';
import {
    AmbientLight,
    DirectionalLight,
    Mesh,
    MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    Vector3,
    WebGLRenderer,
} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {createDimensionOverlay} from './dimensionOverlay.js';

const FIELD_OF_VIEW_DEGREES = 35;
const MODEL_COLOR = '#9db7d9';
const MODEL_MARGIN = 1.05;
const DIMENSIONS_SPACE = 40;
const LIMIT_TOLERANCE = 0.001;

const preventScroll = (event) => event.preventDefault();

function showModel(container, stl, onZoomChange) {
    const geometry = new STLLoader().parse(stl);
    geometry.center();
    geometry.computeBoundingSphere();
    const {radius} = geometry.boundingSphere;
    const boxSize = geometry.boundingBox.getSize(new Vector3()).toArray();

    const material = new MeshStandardMaterial({color: MODEL_COLOR, roughness: 0.65});
    const renderer = new WebGLRenderer({antialias: true, alpha: true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

    const dimensions = createDimensionOverlay(container, boxSize);

    const scene = new Scene();
    scene.add(new Mesh(geometry, material));
    scene.add(new AmbientLight('#ffffff', 0.9));

    const camera = new PerspectiveCamera(FIELD_OF_VIEW_DEGREES, 1, radius / 50, radius * 20);
    camera.up.set(0, 0, 1);

    const light = new DirectionalLight('#ffffff', 2.4);
    light.position.set(-1, 1.5, 1);
    camera.add(light);
    scene.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.zoomToCursor = true;
    controls.minDistance = radius * MODEL_MARGIN;

    const frame = container.parentElement;
    frame.addEventListener('wheel', preventScroll, {passive: false});

    const projected = new Vector3();
    const shift = new Vector3();
    let wholeDistance = 0;

    const isZoomed = () => controls.getDistance() < wholeDistance * (1 - LIMIT_TOLERANCE);

    const moveView = () => {
        camera.position.add(shift);
        controls.target.add(shift);
    };

    /*
     * The further out the view, the closer it stays to the middle of the model, so zooming out
     * always ends on the whole model. The camera is also kept outside the model when it turns
     * around a point near the model's edge.
     */
    const keepModelInView = () => {
        const reach = radius * Math.max(0, 1 - controls.getDistance() / wholeDistance);
        shift.copy(controls.target).clampLength(0, reach).sub(controls.target);
        moveView();

        if (camera.position.length() < controls.minDistance) {
            shift.copy(camera.position).setLength(controls.minDistance).sub(camera.position);
            moveView();
        }

        camera.updateMatrixWorld();
    };

    const draw = () => {
        renderer.render(scene, camera);

        if (dimensions.isVisible()) {
            const {clientWidth: width, clientHeight: height} = container;

            dimensions.draw((corner) => {
                projected.fromArray(corner).project(camera);

                return [(projected.x + 1) * width / 2, (1 - projected.y) * height / 2];
            }, {width, height});
        }
    };

    const update = () => {
        keepModelInView();
        container.dataset.zoomed = String(isZoomed());
        onZoomChange(isZoomed());
        draw();
    };

    const placeCamera = (distance) => {
        const direction = camera.position.clone().sub(controls.target);

        if (direction.lengthSq() === 0) {
            direction.set(0.7, -1, 0.6);
        }

        camera.position.copy(controls.target).add(direction.setLength(distance));
    };

    const fit = () => {
        const {clientWidth, clientHeight} = container;

        if (clientWidth === 0 || clientHeight === 0) {
            return;
        }

        const halfAngle = (FIELD_OF_VIEW_DEGREES * Math.PI) / 360;
        const narrowest = Math.min(1, clientWidth / clientHeight);
        const space = dimensions.isVisible() ? DIMENSIONS_SPACE : 0;
        const shortestSide = Math.min(clientWidth, clientHeight);
        const modelShare = Math.max(0.5, 1 - (2 * space) / shortestSide);
        const wasZoomed = isZoomed();

        wholeDistance = (radius * MODEL_MARGIN) / modelShare / Math.sin(Math.atan(Math.tan(halfAngle) * narrowest));
        controls.maxDistance = wholeDistance;
        placeCamera(wasZoomed ? Math.min(controls.getDistance(), wholeDistance) : wholeDistance);
        camera.aspect = clientWidth / clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(clientWidth, clientHeight);
        controls.update();
        update();
    };

    const reset = () => {
        placeCamera(wholeDistance);
        controls.update();
        update();
    };

    controls.addEventListener('change', update);
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(container);
    fit();

    const showDimensions = (dimensionsMm) => {
        dimensions.show(dimensionsMm);
        fit();
    };

    const dispose = () => {
        frame.removeEventListener('wheel', preventScroll);
        resizeObserver.disconnect();
        controls.dispose();
        dimensions.dispose();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
    };

    return {
        showDimensions,
        reset,
        dispose,
    };
}

function Model3dViewer({stl, label, dimensionsMm = null, zoomSlot = null, onFullScreen = null}) {
    const containerRef = useRef(null);
    const viewerRef = useRef(null);
    const [zoomed, setZoomed] = useState(null);

    useEffect(() => {
        const container = containerRef.current;

        try {
            const viewer = showModel(container, stl, setZoomed);
            viewerRef.current = viewer;

            return () => {
                viewerRef.current = null;
                viewer.dispose();
            };
        } catch (caughtError) {
            log.warn('[Model3dViewer] Could not draw the model', caughtError);
            container.textContent = 'No preview on this device. The files can still be downloaded.';

            return () => container.replaceChildren();
        }
    }, [stl]);

    useEffect(() => {
        viewerRef.current?.showDimensions(dimensionsMm);
    }, [stl, dimensionsMm]);

    const zoomButtons = zoomed !== null && (
        <div className="generated-3d-model-zoom" role="group" aria-label="Zoom">
            <button
                type="button"
                aria-label="Reset zoom"
                title="Reset zoom"
                aria-disabled={!zoomed}
                onClick={() => viewerRef.current?.reset()}
            >
                <ArrowPathIcon/>
            </button>
            {onFullScreen && (
                <button type="button" aria-label="Full screen" title="Full screen" onClick={onFullScreen}>
                    <ArrowsPointingOutIcon/>
                </button>
            )}
        </div>
    );

    return (
        <>
            <div className="generated-3d-model-viewer" ref={containerRef} role="img" aria-label={label}/>
            {zoomSlot && createPortal(zoomButtons, zoomSlot)}
        </>
    );
}

Model3dViewer.propTypes = {
    stl: PropTypes.instanceOf(ArrayBuffer).isRequired,
    label: PropTypes.string.isRequired,
    dimensionsMm: PropTypes.arrayOf(PropTypes.number),
    zoomSlot: PropTypes.instanceOf(Element),
    onFullScreen: PropTypes.func,
};

export default Model3dViewer;
