import {lazy, Suspense, useEffect, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {ArrowDownTrayIcon} from '@heroicons/react/20/solid';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../media/MediaActions.jsx';
import useModel3dStatus from '../hooks/useModel3dStatus.js';
import {
    MODEL_3D_COMPLETED,
    MODEL_3D_FAILED,
    MODEL_3D_PART,
    fetchModel3dFile,
    isModel3dPending,
} from '../service/Model3dService.js';
import ProgressBar from '../common/ProgressBar.jsx';
import {formatMm} from './dimensionLines.js';
import './Generated3dModel.css';

const Model3dViewer = lazy(() => import('./Model3dViewer.jsx'));

const PREVIEW_FORMAT = 'stl';

function fileName(prompt, modelId, format) {
    const promptSlug = (prompt || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 40)
        .replace(/^-+|-+$/g, '');

    return `${promptSlug || '3d-model'}-${modelId.slice(0, 8)}.${format}`;
}

function sizeText(dimensionsMm) {
    return dimensionsMm ? `${dimensionsMm.map(formatMm).join(' × ')} mm` : null;
}

function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function Spinner() {
    return (
        <div className="generated-3d-model-status" role="status">
            <span className="generated-3d-model-spinner" aria-label="Loading 3D model"/>
        </div>
    );
}

function Generated3dModel({model}) {
    const current = useModel3dStatus(model);
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === 'undefined');
    const [stl, setStl] = useState(/** @type {ArrayBuffer | null} */ (null));
    const [loadError, setLoadError] = useState(false);
    const [downloading, setDownloading] = useState(null);
    const [downloadError, setDownloadError] = useState(false);
    const [showDimensions, setShowDimensions] = useState(true);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const frameRef = useRef(null);

    const modelId = current?.modelId;
    const pending = isModel3dPending(current);
    const completed = current?.status === MODEL_3D_COMPLETED;
    const failed = current?.status === MODEL_3D_FAILED;

    useEffect(() => {
        if (isVisible || !frameRef.current) {
            return undefined;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setIsVisible(true);
            }
        }, {rootMargin: '200px'});

        observer.observe(frameRef.current);

        return () => observer.disconnect();
    }, [isVisible]);

    useEffect(() => {
        if (!completed || !isVisible || !modelId) {
            return undefined;
        }

        const controller = new AbortController();

        fetchModel3dFile(modelId, PREVIEW_FORMAT, controller.signal)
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

                log.error('[Generated3dModel] Failed to load 3D model', modelId, caughtError);
                setLoadError(true);
            });

        return () => controller.abort();
    }, [completed, isVisible, modelId]);

    if (!modelId) {
        return null;
    }

    const download = async (format) => {
        setDownloading(format);
        setDownloadError(false);

        try {
            saveBlob(await fetchModel3dFile(modelId, format), fileName(current.prompt, modelId, format));
        } catch (caughtError) {
            log.error('[Generated3dModel] Failed to download', modelId, format, caughtError);
            setDownloadError(true);
        } finally {
            setDownloading(null);
        }
    };

    const isPart = current.kind === MODEL_3D_PART;
    const size = sizeText(current.dimensionsMm);
    const detailsId = `generated-3d-model-details-${modelId}`;
    const detailRows = [
        current.prompt && {label: 'Prompt', value: current.prompt, copyText: current.prompt, prose: true},
        {label: 'Made as', value: isPart ? 'CAD part' : 'Sculpt from a picture'},
    ].filter(Boolean);

    return (
        <div className="generated-3d-model" data-status={current.status}>
            <div className="generated-3d-model-frame" ref={frameRef}>
                {pending && (
                    <div className="generated-3d-model-status" role="status">
                        <span className="generated-3d-model-status-title">
                            {isPart ? 'Designing 3D part…' : 'Sculpting 3D model…'}
                        </span>
                        <div className="generated-3d-model-progress">
                            <ProgressBar percent={current.progress} label={current.progressMessage || 'Waiting to start'}/>
                        </div>
                    </div>
                )}
                {failed && (
                    <div className="generated-3d-model-status generated-3d-model-status--error" role="alert">
                        {current.errorMessage || 'The 3D model could not be generated. Please try again.'}
                    </div>
                )}
                {completed && stl && (
                    <Suspense fallback={<Spinner/>}>
                        <Model3dViewer
                            stl={stl}
                            label={current.prompt || 'Generated 3D model'}
                            dimensionsMm={showDimensions ? current.dimensionsMm : null}
                        />
                    </Suspense>
                )}
                {completed && stl && size && (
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
                {completed && !stl && !loadError && <Spinner/>}
                {completed && loadError && (
                    <div className="generated-3d-model-status generated-3d-model-status--error" role="alert">
                        This 3D model could not be loaded.
                    </div>
                )}
            </div>
            {completed && size && (
                <div className="generated-3d-model-size">
                    {size}
                    {isPart && ' · Check the measurements before printing.'}
                </div>
            )}
            {completed && (
                <MediaActions>
                    {current.formats.map((format) => (
                        <MediaAction
                            key={format}
                            icon={ArrowDownTrayIcon}
                            label={format.toUpperCase()}
                            aria-label={`Download ${format.toUpperCase()}`}
                            onClick={() => download(format)}
                            disabled={downloading !== null}
                        />
                    ))}
                    <MediaDetailsToggle
                        open={isDetailsOpen}
                        onToggle={() => setIsDetailsOpen((previousValue) => !previousValue)}
                        controls={detailsId}
                    />
                </MediaActions>
            )}
            {downloadError && (
                <div className="generated-3d-model-status--error" role="alert">The file could not be downloaded. Please try again.</div>
            )}
            {completed && isDetailsOpen && <MediaDetails id={detailsId} rows={detailRows}/>}
        </div>
    );
}

Generated3dModel.propTypes = {
    model: PropTypes.shape({
        modelId: PropTypes.string,
        kind: PropTypes.string,
        prompt: PropTypes.string,
        status: PropTypes.string,
        formats: PropTypes.arrayOf(PropTypes.string),
        dimensionsMm: PropTypes.arrayOf(PropTypes.number),
    }).isRequired,
};

export default Generated3dModel;
