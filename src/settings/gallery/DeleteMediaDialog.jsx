import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import PropTypes from "prop-types";
import log from "loglevel";

import "./DeleteMediaDialog.css";
import {handleDialogKeyDown} from "../../util/dialogFocus.js";
import {deleteMedia} from "./mediaActions.js";
import {mediaLabel, MEDIA_NOUNS} from "./mediaItems.js";

function DeleteMediaDialog({item, admin, onCancel, onDeleted}) {
    const [deleting, setDeleting] = useState(false);
    const [deleteError, setDeleteError] = useState(null);

    const dialogRef = useRef(null);
    const cancelButtonRef = useRef(null);

    const noun = MEDIA_NOUNS[item.kind];

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        cancelButtonRef.current?.focus();

        return () => {
            previouslyFocused?.focus?.();
        };
    }, []);

    const handleConfirm = async () => {
        if (deleting) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);

        try {
            await deleteMedia(item, admin);
            onDeleted(item.key);
        } catch (caughtError) {
            if (caughtError.status === 404) {
                onDeleted(item.key);
                return;
            }

            log.error('[DeleteMediaDialog] Delete failed', item.key, caughtError);
            setDeleteError(`Could not delete the ${noun}. Please try again.`);
            setDeleting(false);
        }
    };

    const handleKeyDown = (event) => {
        event.stopPropagation();
        handleDialogKeyDown(event, {containerElement: dialogRef.current, onDismiss: onCancel});
    };

    return createPortal(
        <div className="delete-media-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <div
                ref={dialogRef}
                className="delete-media-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-media-dialog-title"
            >
                <h3 className="delete-media-dialog-title" id="delete-media-dialog-title">
                    Delete {noun}?
                </h3>

                <p className="delete-media-dialog-body">
                    <span className="delete-media-dialog-label">{`"${mediaLabel(item)}"`}</span>
                    will be permanently deleted. This cannot be undone.
                    {(item.chatMessageId || item.chatId) && (
                        ` It was shown in a conversation — the next time that chat is loaded, the ${noun} will be gone from it too.`
                    )}
                </p>

                {deleteError && (
                    <p className="delete-media-dialog-error" role="alert">{deleteError}</p>
                )}

                <div className="delete-media-dialog-actions">
                    <button
                        ref={cancelButtonRef}
                        type="button"
                        className="delete-media-dialog-cancel"
                        disabled={deleting}
                        onClick={onCancel}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="delete-media-dialog-confirm"
                        disabled={deleting}
                        onClick={handleConfirm}
                    >
                        {deleting ? "Deleting…" : "Delete"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

DeleteMediaDialog.propTypes = {
    item: PropTypes.shape({
        key: PropTypes.string.isRequired,
        kind: PropTypes.string.isRequired,
        chatMessageId: PropTypes.string,
        chatId: PropTypes.string
    }).isRequired,
    admin: PropTypes.bool,
    onCancel: PropTypes.func.isRequired,
    onDeleted: PropTypes.func.isRequired
};

export default DeleteMediaDialog;
