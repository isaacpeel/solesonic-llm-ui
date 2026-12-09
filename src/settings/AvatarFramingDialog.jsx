import {useEffect, useMemo, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {handleDialogKeyDown} from '../util/dialogFocus.js';
import avatarFramingService from '../service/AvatarFramingService.js';
import {ImageGenerationError} from '../service/ImageGenerationService.js';
import ProgressBar from '../common/ProgressBar.jsx';
import './AvatarFramingDialog.css';

const ASK = 'ask';
const WORKING = 'working';
const REVIEW = 'review';
const FAILED = 'failed';

export const CROP = 'crop';
export const CROP_WITH_AI = 'crop-with-ai';

const GENERIC_FAILURE = 'The photo could not be cropped. You can still use the original.';

const MODES = {
    [CROP]: {
        run: avatarFramingService.crop,
        workingTitle: 'Cropping your photo…',
        resultLabel: 'Cropped',
        useResult: 'Use cropped',
    },
    [CROP_WITH_AI]: {
        run: avatarFramingService.cropWithAi,
        workingTitle: 'Cropping and editing your photo…',
        resultLabel: 'AI edited',
        useResult: 'Use AI version',
    },
};

const useObjectUrl = (file) => {
    const objectUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

    useEffect(() => () => {
        if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
        }
    }, [objectUrl]);

    return objectUrl;
};

export const failureMessageFor = (caughtError) => {
    if (caughtError?.serverMessage) {
        return caughtError.serverMessage;
    }

    if (caughtError instanceof ImageGenerationError) {
        return caughtError.message;
    }

    return caughtError?.message ? `${GENERIC_FAILURE} (${caughtError.message})` : GENERIC_FAILURE;
};

function AvatarFramingDialog({file, onUse, onCancel}) {
    const [stage, setStage] = useState(ASK);
    const [mode, setMode] = useState(null);
    const [progress, setProgress] = useState({percent: 0, message: ''});
    const [resultFile, setResultFile] = useState(null);
    const [failureMessage, setFailureMessage] = useState(null);

    const dialogRef = useRef(null);
    const primaryButtonRef = useRef(null);
    const abortControllerRef = useRef(null);

    const originalUrl = useObjectUrl(file);
    const resultUrl = useObjectUrl(resultFile);

    useEffect(() => {
        primaryButtonRef.current?.focus();
    }, [stage]);

    useEffect(() => () => abortControllerRef.current?.abort(), []);

    const start = async (chosenMode) => {
        const abortController = new AbortController();
        abortControllerRef.current = abortController;
        setMode(chosenMode);
        setProgress({percent: 0, message: 'Starting'});
        setStage(WORKING);

        try {
            const result = await MODES[chosenMode].run(file, {
                signal: abortController.signal,
                onProgress: (update) => {
                    if (!abortController.signal.aborted) {
                        setProgress(update);
                    }
                },
            });

            if (!abortController.signal.aborted) {
                setResultFile(result);
                setStage(REVIEW);
            }
        } catch (caughtError) {
            if (abortController.signal.aborted) {
                return;
            }

            log.error('[AvatarFramingDialog] Framing failed:', caughtError);
            setFailureMessage(failureMessageFor(caughtError));
            setStage(FAILED);
        }
    };

    const cancel = () => {
        abortControllerRef.current?.abort();
        onCancel();
    };

    const handleKeyDown = (event) => handleDialogKeyDown(event, {
        containerElement: dialogRef.current,
        onDismiss: cancel,
    });

    const preview = (url, label) => (
        <figure className="avatar-framing-preview">
            {url && <img src={url} alt={label} className="avatar-framing-image"/>}
            <figcaption>{label}</figcaption>
        </figure>
    );

    const modeCopy = mode ? MODES[mode] : null;

    return createPortal(
        <div className="avatar-framing-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <div
                ref={dialogRef}
                className="avatar-framing-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="avatar-framing-title"
            >
                {stage === ASK && (
                    <>
                        <h3 className="avatar-framing-title" id="avatar-framing-title">Crop your photo?</h3>
                        <div className="avatar-framing-previews">{preview(originalUrl, 'Your photo')}</div>
                        <p className="avatar-framing-body">
                            <strong>Crop</strong> finds your face and crops a square around it, in a few seconds.{' '}
                            <strong>Crop with AI</strong> also has the image editor tidy the background and lighting,
                            which takes a minute or two. You choose which version to use before anything is saved.
                        </p>
                        <div className="avatar-framing-actions">
                            <button type="button" onClick={cancel}>Cancel</button>
                            <button type="button" onClick={() => onUse(file)}>Use as is</button>
                            <button type="button" onClick={() => start(CROP)}>Crop</button>
                            <button ref={primaryButtonRef} type="button" className="avatar-framing-primary" onClick={() => start(CROP_WITH_AI)}>
                                Crop with AI
                            </button>
                        </div>
                    </>
                )}

                {stage === WORKING && (
                    <>
                        <h3 className="avatar-framing-title" id="avatar-framing-title">{modeCopy.workingTitle}</h3>
                        <div className="avatar-framing-previews">{preview(originalUrl, 'Your photo')}</div>
                        <ProgressBar percent={progress.percent} label={progress.message || 'Working'}/>
                        <div className="avatar-framing-actions">
                            <button ref={primaryButtonRef} type="button" onClick={cancel}>Cancel</button>
                        </div>
                    </>
                )}

                {stage === REVIEW && (
                    <>
                        <h3 className="avatar-framing-title" id="avatar-framing-title">Which one do you want?</h3>
                        <div className="avatar-framing-previews">
                            {preview(originalUrl, 'Original')}
                            {preview(resultUrl, modeCopy.resultLabel)}
                        </div>
                        {mode === CROP_WITH_AI && (
                            <p className="avatar-framing-body">Check the AI version still looks like you.</p>
                        )}
                        <div className="avatar-framing-actions">
                            <button type="button" onClick={cancel}>Cancel</button>
                            <button type="button" onClick={() => onUse(file)}>Use original</button>
                            <button ref={primaryButtonRef} type="button" className="avatar-framing-primary" onClick={() => onUse(resultFile)}>
                                {modeCopy.useResult}
                            </button>
                        </div>
                    </>
                )}

                {stage === FAILED && (
                    <>
                        <h3 className="avatar-framing-title" id="avatar-framing-title">Could not crop the photo</h3>
                        <p className="avatar-framing-error" role="alert">{failureMessage}</p>
                        <div className="avatar-framing-actions">
                            <button type="button" onClick={cancel}>Cancel</button>
                            <button ref={primaryButtonRef} type="button" className="avatar-framing-primary" onClick={() => onUse(file)}>
                                Use original
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    );
}

AvatarFramingDialog.propTypes = {
    file: PropTypes.object.isRequired,
    onUse: PropTypes.func.isRequired,
    onCancel: PropTypes.func.isRequired,
};

export default AvatarFramingDialog;
