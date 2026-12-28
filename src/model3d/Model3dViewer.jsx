import {useEffect, useRef} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {
    AmbientLight,
    BufferGeometry,
    DirectionalLight,
    Float32BufferAttribute,
    Group,
    LineBasicMaterial,
    LineSegments,
    Mesh,
    MeshStandardMaterial,
    PerspectiveCamera,
    Scene,
    Vector3,
    WebGLRenderer,
} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';
import {CSS2DObject, CSS2DRenderer} from 'three/addons/renderers/CSS2DRenderer.js';
import {dimensionLines, formatMm} from './dimensionLines.js';

const FIELD_OF_VIEW_DEGREES = 35;
const MODEL_COLOR = '#9db7d9';
const PLAIN_MARGIN = 1.05;
const DIMENSIONS_MARGIN = 1.3;

function createDimensions(container, boxSize) {
    const group = new Group();
    const geometry = new BufferGeometry();
    const material = new LineBasicMaterial({color: getComputedStyle(container).color});
    const lines = new LineSegments(geometry, material);
    lines.frustumCulled = false;
    group.add(lines);

    const labels = boxSize.map(() => {
        const element = document.createElement('span');
        element.className = 'generated-3d-model-dimension';
        const label = new CSS2DObject(element);
        group.add(label);

        return label;
    });

    group.visible = false;

    return {
        group,
        place: (cameraPosition) => {
            const placed = dimensionLines(boxSize, cameraPosition);
            geometry.setAttribute('position', new Float32BufferAttribute(placed.flatMap(({segments}) => segments.flat(2)), 3));
            placed.forEach(({labelPosition}, index) => labels[index].position.set(...labelPosition));
        },
        show: (dimensionsMm) => {
            group.visible = Boolean(dimensionsMm);
            dimensionsMm?.forEach((side, index) => {
                labels[index].element.textContent = `${formatMm(side)} mm`;
            });
        },
        dispose: () => {
            geometry.dispose();
            material.dispose();
        },
    };
}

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

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.domElement.className = 'generated-3d-model-dimensions';
    labelRenderer.domElement.setAttribute('aria-hidden', 'true');
    container.appendChild(labelRenderer.domElement);

    const scene = new Scene();
    scene.add(new Mesh(geometry, material));
    scene.add(new AmbientLight('#ffffff', 0.9));

    const dimensions = createDimensions(container, boxSize);
    scene.add(dimensions.group);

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

    const draw = () => {
        if (dimensions.group.visible) {
            dimensions.place(camera.position);
        }

        renderer.render(scene, camera);
        labelRenderer.render(scene, camera);
    };

    const fit = () => {
        const {clientWidth, clientHeight} = container;

        if (clientWidth === 0 || clientHeight === 0) {
            return;
        }

        const halfAngle = (FIELD_OF_VIEW_DEGREES * Math.PI) / 360;
        const narrowest = Math.min(1, clientWidth / clientHeight);
        const margin = dimensions.group.visible ? DIMENSIONS_MARGIN : PLAIN_MARGIN;
        const distance = (radius * margin) / Math.sin(Math.atan(Math.tan(halfAngle) * narrowest));
        const direction = camera.position.lengthSq() > 0 ? camera.position.clone() : camera.position.clone().set(0.7, -1, 0.6);

        camera.position.copy(direction.normalize().multiplyScalar(distance));
        camera.aspect = clientWidth / clientHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(clientWidth, clientHeight);
        labelRenderer.setSize(clientWidth, clientHeight);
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
        labelRenderer.domElement.remove();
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
