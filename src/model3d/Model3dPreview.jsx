import {lazy, Suspense, useEffect, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {fetchModel3dFile, fetchModel3dFileAdmin} from '../service/Model3dService.js';
import useIsMobile from '../hooks/useIsMobile.js';
import Model3dFullScreen from './Model3dFullScreen.jsx';
import './Generated3dModel.css';

const Model3dViewer = lazy(() => import('./Model3dViewer.jsx'));

const PREVIEW_FORMAT = 'stl';

export function Model3dSpinner() {
    return (
        <div className="generated-3d-model-status" role="status">
            <span className="generated-3d-model-spinner" aria-label="Loading 3D model"/>
        </div>
    );
}

function Model3dPreview({modelId, label, dimensionsMm = null, admin = false, zoomSlot = null}) {
    const [stl, setStl] = useState(/** @type {ArrayBuffer | null} */ (null));
    const [loadError, setLoadError] = useState(false);
    const [showDimensions, setShowDimensions] = useState(true);
    const [isFullScreen, setIsFullScreen] = useState(false);
    const isMobile = useIsMobile();

    useEffect(() => {
        const controller = new AbortController();
        const fetchFile = admin ? fetchModel3dFileAdmin : fetchModel3dFile;

        fetchFile(modelId, PREVIEW_FORMAT, controller.signal)
            .then((blob) => blob.arrayBuffer())
            .then((bytes) => {
                if (!controller.signal.aborted) {
                    setStl(bytes);
                }
            })
            .catch((caughtError) => {
                if (caughtError?.name === 'AbortError') {
                    return;
                }

                log.error('[Model3dPreview] Failed to load 3D model', modelId, caughtError);
                setLoadError(true);
            });

        return () => controller.abort();
    }, [modelId, admin]);

    if (loadError) {
        return (
            <div className="generated-3d-model-status generated-3d-model-status--error" role="alert">
                This 3D model could not be loaded.
            </div>
        );
    }

    if (!stl) {
        return <Model3dSpinner/>;
    }

    const viewer = (slot, onFullScreen = null) => (
        <>
            <Suspense fallback={<Model3dSpinner/>}>
                <Model3dViewer
                    stl={stl}
                    label={label}
                    dimensionsMm={showDimensions ? dimensionsMm : null}
                    zoomSlot={slot}
                    onFullScreen={onFullScreen}
                />
            </Suspense>
            {dimensionsMm && (
                <button
                    type="button"
                    className="generated-3d-model-dimensions-toggle"
                    role="switch"
                    aria-checked={showDimensions}
                    onClick={() => setShowDimensions((previousValue) => !previousValue)}
                >
                    Dimensions
                    <span className="generated-3d-model-dimensions-track" aria-hidden="true"/>
                </button>
            )}
        </>
    );

    return (
        <>
            {viewer(zoomSlot, isMobile ? () => setIsFullScreen(true) : null)}
            {isFullScreen && (
                <Model3dFullScreen label={label} onClose={() => setIsFullScreen(false)}>
                    {(slot) => viewer(slot)}
                </Model3dFullScreen>
            )}
        </>
    );
}

Model3dPreview.propTypes = {
    modelId: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    dimensionsMm: PropTypes.arrayOf(PropTypes.number),
    admin: PropTypes.bool,
    zoomSlot: PropTypes.instanceOf(Element),
};

export default Model3dPreview;
