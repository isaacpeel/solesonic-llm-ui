import PropTypes from 'prop-types';
import {ClockIcon} from '@heroicons/react/20/solid';
import './QueuedMessageChip.css';

function QueuedMessageChip({text, onUnqueue}) {
    return (
        <div className="queued-message-chip" role="status">
            <ClockIcon className="queued-message-chip-icon" aria-hidden="true"/>
            <span className="queued-message-chip-label">Queued</span>
            <span className="queued-message-chip-text">{text}</span>
            <button
                type="button"
                className="queued-message-chip-dismiss"
                onMouseDown={(event) => {
                    event.preventDefault();
                    onUnqueue();
                }}
                aria-label="Unqueue message and edit it"
                title="Unqueue and edit"
            >
                ×
            </button>
        </div>
    );
}

QueuedMessageChip.propTypes = {
    text: PropTypes.string.isRequired,
    onUnqueue: PropTypes.func.isRequired,
};

export default QueuedMessageChip;
