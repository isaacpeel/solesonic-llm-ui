import {useEffect, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {ArrowDownTrayIcon} from '@heroicons/react/20/solid';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../media/MediaActions.jsx';
import useModel3dStatus from '../hooks/useModel3dStatus.js';
import {
    MODEL_3D_COMPLETED,
    MODEL_3D_FAILED,
    MODEL_3D_PART,
    isModel3dPending,
    model3dMadeAs,
} from '../service/Model3dService.js';
import ProgressBar from '../common/ProgressBar.jsx';
import {sizeText} from './dimensionLines.js';
import {downloadModel3d} from './downloadModel3d.js';
import Model3dPreview, {Model3dSpinner} from './Model3dPreview.jsx';
import './Generated3dModel.css';

function Generated3dModel({model}) {
    const current = useModel3dStatus(model);
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === 'undefined');
    const [downloading, setDownloading] = useState(null);
    const [downloadError, setDownloadError] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const [zoomSlot, setZoomSlot] = useState(null);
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

    if (!modelId) {
        return null;
    }

    const download = async (format) => {
        setDownloading(format);
        setDownloadError(false);

        try {
            await downloadModel3d(current, format);
        } catch (caughtError) {
            log.error('[Generated3dModel] Failed to download', modelId, format, caughtError);
            setDownloadError(true);
        } finally {
            setDownloading(null);
        }
    };

    const isPart = current.kind === MODEL_3D_PART;
    const pendingTitle = isPart ? 'Designing 3D part…' : 'Sculpting 3D model…';
    const size = sizeText(current.dimensionsMm);
    const detailsId = `generated-3d-model-details-${modelId}`;
    const detailRows = [
        current.prompt && {label: 'Prompt', value: current.prompt, copyText: current.prompt, prose: true},
        {label: 'Made as', value: model3dMadeAs(current.kind, current.edited)},
    ].filter(Boolean);

    return (
        <div className="generated-3d-model" data-status={current.status}>
            <div className="generated-3d-model-frame" ref={frameRef}>
                {pending && (
                    <div className="generated-3d-model-status" role="status">
                        <span className="generated-3d-model-status-title">
                            {current.edited ? 'Changing 3D model…' : pendingTitle}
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
                {completed && (isVisible ? (
                    <Model3dPreview
                        key={modelId}
                        modelId={modelId}
                        label={current.prompt || 'Generated 3D model'}
                        dimensionsMm={current.dimensionsMm}
                        zoomSlot={zoomSlot}
                    />
                ) : <Model3dSpinner/>)}
            </div>
            {completed && size && (
                <div className="generated-3d-model-size">
                    {size}
                    {isPart && ' · Check the measurements before printing.'}
                </div>
            )}
            {completed && current.notes?.length > 0 && (
                <ul className="generated-3d-model-notes">
                    {current.notes.map((note) => <li key={note}>{note}</li>)}
                </ul>
            )}
            {completed && (
                <MediaActions>
                    <div ref={setZoomSlot}/>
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
        edited: PropTypes.bool,
        prompt: PropTypes.string,
        status: PropTypes.string,
        formats: PropTypes.arrayOf(PropTypes.string),
        dimensionsMm: PropTypes.arrayOf(PropTypes.number),
        notes: PropTypes.arrayOf(PropTypes.string),
    }).isRequired,
};

export default Generated3dModel;
