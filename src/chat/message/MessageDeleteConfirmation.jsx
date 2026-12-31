import {useEffect, useRef} from 'react';
import './MessageDeleteConfirmation.css';

const STREAMING_REFUSAL = 'Wait for the response to finish.';

function MessageDeleteConfirmation({busy = false, deleting, takeFocus, onCancel, onConfirm}) {
    const rowRef = useRef(null);
    const cancelRef = useRef(null);

    useEffect(() => {
        rowRef.current.scrollIntoView?.({block: 'nearest', behavior: 'smooth'});
    }, []);

    useEffect(() => {
        if (!takeFocus) {
            return undefined;
        }

        const container = rowRef.current.parentElement;
        cancelRef.current.focus({preventScroll: true});

        return () => container.querySelector('.message-delete-button')?.focus({preventScroll: true});
    }, [takeFocus]);

    const handleKeyDown = (event) => {
        if (event.key === 'Escape' && !deleting) {
            event.stopPropagation();
            onCancel();
        }
    };

    return (
        <div
            ref={rowRef}
            className="message-delete-confirmation"
            role="group"
            aria-label="Delete message?"
            onKeyDown={handleKeyDown}
        >
            <span className="message-delete-confirmation-text">Permanently delete this message?</span>
            <button
                type="button"
                className="message-delete-confirmation-link message-delete-confirmation-link--delete"
                disabled={deleting || busy}
                title={busy ? STREAMING_REFUSAL : undefined}
                onClick={onConfirm}
            >
                {deleting ? 'Deleting…' : 'Delete'}
            </button>
            <button
                ref={cancelRef}
                type="button"
                className="message-delete-confirmation-link"
                disabled={deleting}
                onClick={onCancel}
            >
                Cancel
            </button>
        </div>
    );
}

export default MessageDeleteConfirmation;
