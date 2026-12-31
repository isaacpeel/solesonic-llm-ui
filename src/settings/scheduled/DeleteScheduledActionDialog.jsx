import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import PropTypes from "prop-types";
import log from "loglevel";

import "../interests/DeleteInterestAgentDialog.css";
import {handleDialogKeyDown} from "../../util/dialogFocus.js";
import scheduledActionService from "../../service/ScheduledActionService.js";

function DeleteScheduledActionDialog({action, onCancel, onDeleted}) {
    const [deleting, setDeleting] = useState(false);
    const [deleteFailed, setDeleteFailed] = useState(false);
    const dialogRef = useRef(null);
    const cancelButtonRef = useRef(null);

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        cancelButtonRef.current?.focus();

        return () => previouslyFocused?.focus?.();
    }, []);

    const handleConfirm = async () => {
        setDeleting(true);
        setDeleteFailed(false);

        try {
            await scheduledActionService.deleteAction(action.id);
            onDeleted(action);
        } catch (caughtError) {
            if (caughtError?.status === 404) {
                onDeleted(action);
                return;
            }

            log.error('[DeleteScheduledActionDialog] Delete failed', action.id, caughtError);
            setDeleteFailed(true);
            setDeleting(false);
        }
    };

    const handleKeyDown = (event) => handleDialogKeyDown(event, {
        containerElement: dialogRef.current,
        onDismiss: deleting ? () => {} : onCancel,
    });

    return createPortal(
        <div className="interest-dialog-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <div ref={dialogRef} className="interest-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-scheduled-title">
                <h3 className="interest-dialog-title" id="delete-scheduled-title">Delete {action.title}?</h3>
                <p className="interest-dialog-body">It won&apos;t run again. Chats it already made stay.</p>

                {deleteFailed && <p className="interest-dialog-error" role="alert">Couldn&apos;t delete this. Please try again.</p>}

                <div className="interest-dialog-actions">
                    <button ref={cancelButtonRef} type="button" className="interest-dialog-cancel" disabled={deleting} onClick={onCancel}>
                        Cancel
                    </button>
                    <button type="button" className="interest-dialog-confirm" disabled={deleting} onClick={() => void handleConfirm()}>
                        {deleting ? "Deleting…" : "Delete"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

DeleteScheduledActionDialog.propTypes = {
    action: PropTypes.shape({id: PropTypes.string.isRequired, title: PropTypes.string.isRequired}).isRequired,
    onCancel: PropTypes.func.isRequired,
    onDeleted: PropTypes.func.isRequired,
};

export default DeleteScheduledActionDialog;
