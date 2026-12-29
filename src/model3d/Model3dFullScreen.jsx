import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import PropTypes from 'prop-types';
import {XMarkIcon} from '@heroicons/react/20/solid';
import {handleDialogKeyDown} from '../util/dialogFocus.js';

function Model3dFullScreen({label, onClose, children}) {
    const [zoomSlot, setZoomSlot] = useState(null);
    const dialogRef = useRef(null);
    const closeButtonRef = useRef(null);

    useEffect(() => {
        const previouslyFocused = document.activeElement;
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = 'hidden';
        closeButtonRef.current?.focus();

        return () => {
            document.body.style.overflow = previousOverflow;
            previouslyFocused?.focus?.();
        };
    }, []);

    const handleKeyDown = (event) => {
        event.stopPropagation();
        handleDialogKeyDown(event, {containerElement: dialogRef.current, onDismiss: onClose});
    };

    return createPortal(
        <div
            ref={dialogRef}
            className="generated-3d-model-full-screen"
            role="dialog"
            aria-modal="true"
            aria-label={`${label}, full screen`}
            onKeyDown={handleKeyDown}
        >
            <div className="generated-3d-model-full-screen-stage">{children(zoomSlot)}</div>
            <button
                type="button"
                ref={closeButtonRef}
                className="generated-3d-model-full-screen-close"
                onClick={onClose}
                aria-label="Close full screen"
            >
                <XMarkIcon/>
            </button>
            <div className="generated-3d-model-full-screen-zoom" ref={setZoomSlot}/>
        </div>,
        document.body
    );
}

Model3dFullScreen.propTypes = {
    label: PropTypes.string.isRequired,
    onClose: PropTypes.func.isRequired,
    children: PropTypes.func.isRequired,
};

export default Model3dFullScreen;
