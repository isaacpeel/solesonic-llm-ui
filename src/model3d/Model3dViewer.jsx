import {useEffect, useRef} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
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

function showModel(container, stl) {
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
    controls.enableZoom = false;
    controls.enablePan = false;
    renderer.domElement.style.touchAction = 'pan-y';

    const projected = new Vector3();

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
        const distance = (radius * MODEL_MARGIN) / modelShare / Math.sin(Math.atan(Math.tan(halfAngle) * narrowest));
        const direction = camera.position.lengthSq() > 0 ? camera.position.clone() : camera.position.clone().set(0.7, -1, 0.6);

        camera.position.copy(direction.normalize().multiplyScalar(distance));
        camera.aspect = clientWidth / clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(clientWidth, clientHeight);
        controls.update();
        draw();
    };

    controls.addEventListener('change', draw);
    const resizeObserver = new ResizeObserver(fit);
    resizeObserver.observe(container);
    fit();

    const showDimensions = (dimensionsMm) => {
        dimensions.show(dimensionsMm);
        fit();
    };

    const dispose = () => {
        resizeObserver.disconnect();
        controls.dispose();
        dimensions.dispose();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
    };

    return {showDimensions, dispose};
}

function Model3dViewer({stl, label, dimensionsMm = null}) {
    const containerRef = useRef(null);
    const viewerRef = useRef(null);

    useEffect(() => {
        const container = containerRef.current;

        try {
            const viewer = showModel(container, stl);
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

    return <div className="generated-3d-model-viewer" ref={containerRef} role="img" aria-label={label}/>;
}

Model3dViewer.propTypes = {
    stl: PropTypes.instanceOf(ArrayBuffer).isRequired,
    label: PropTypes.string.isRequired,
    dimensionsMm: PropTypes.arrayOf(PropTypes.number),
};

export default Model3dViewer;
