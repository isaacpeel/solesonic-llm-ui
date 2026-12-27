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
    WebGLRenderer,
} from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {STLLoader} from 'three/addons/loaders/STLLoader.js';

const FIELD_OF_VIEW_DEGREES = 35;
const MODEL_COLOR = '#9db7d9';

function showModel(container, stl) {
    const geometry = new STLLoader().parse(stl);
    geometry.center();
    geometry.computeBoundingSphere();
    const {radius} = geometry.boundingSphere;

    const material = new MeshStandardMaterial({color: MODEL_COLOR, roughness: 0.65});
    const renderer = new WebGLRenderer({antialias: true, alpha: true});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.appendChild(renderer.domElement);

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

    const draw = () => renderer.render(scene, camera);

    const fit = () => {
        const {clientWidth, clientHeight} = container;

        if (clientWidth === 0 || clientHeight === 0) {
            return;
        }

        const halfAngle = (FIELD_OF_VIEW_DEGREES * Math.PI) / 360;
        const narrowest = Math.min(1, clientWidth / clientHeight);
        const distance = (radius * 1.05) / Math.sin(Math.atan(Math.tan(halfAngle) * narrowest));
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

    return () => {
        resizeObserver.disconnect();
        controls.dispose();
        geometry.dispose();
        material.dispose();
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
    };
}

function Model3dViewer({stl, label}) {
    const containerRef = useRef(null);

    useEffect(() => {
        const container = containerRef.current;

        try {
            return showModel(container, stl);
        } catch (caughtError) {
            log.warn('[Model3dViewer] Could not draw the model', caughtError);
            container.textContent = 'No preview on this device. The files can still be downloaded.';

            return () => container.replaceChildren();
        }
    }, [stl]);

    return <div className="generated-3d-model-viewer" ref={containerRef} role="img" aria-label={label}/>;
}

Model3dViewer.propTypes = {
    stl: PropTypes.instanceOf(ArrayBuffer).isRequired,
    label: PropTypes.string.isRequired,
};

export default Model3dViewer;
