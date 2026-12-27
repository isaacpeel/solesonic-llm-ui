import {useEffect, useRef} from "react";
import {createPortal} from "react-dom";

import "./DeleteChatDialog.css";
import {handleDialogKeyDown} from "../../util/dialogFocus.js";

const STREAMING_REFUSAL = "Wait for the response to finish.";

function DeleteMessageDialog({text, streaming, deleting, onCancel, onConfirm}) {
    const dialogRef = useRef(null);
    const cancelButtonRef = useRef(null);
    const label = text?.trim();

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        cancelButtonRef.current?.focus();

        return () => {
            previouslyFocused?.focus?.();
        };
    }, []);

    const handleKeyDown = (event) => handleDialogKeyDown(event, {
        containerElement: dialogRef.current,
        onDismiss: deleting ? () => {} : onCancel,
    });

    return createPortal(
        <div className="delete-chat-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <div
                ref={dialogRef}
                className="delete-chat-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-message-dialog-title"
            >
                <h3 className="delete-chat-dialog-title" id="delete-message-dialog-title">
                    Delete message?
                </h3>

                <p className="delete-chat-dialog-body">
                    {label && <span className="delete-chat-dialog-label">{`"${label}"`}</span>}
                    This message, its attachments, generated images, videos and 3D models, and
                    anything remembered only from it will be permanently deleted. This cannot be undone.
                </p>

                <div className="delete-chat-dialog-actions">
                    <button
                        ref={cancelButtonRef}
                        type="button"
                        className="delete-chat-dialog-cancel"
                        disabled={deleting}
                        onClick={onCancel}
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        className="delete-chat-dialog-confirm"
                        disabled={deleting || streaming}
                        title={streaming ? STREAMING_REFUSAL : undefined}
                        onClick={onConfirm}
                    >
                        {deleting ? "Deleting…" : "Delete"}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

export default DeleteMessageDialog;
