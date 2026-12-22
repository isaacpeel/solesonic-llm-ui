import {TrashIcon} from '@heroicons/react/20/solid';
import './MessageDeleteButton.css';

function MessageDeleteButton({onDelete}) {
    return (
        <button
            type="button"
            className="message-delete-button"
            onClick={onDelete}
            aria-label="Delete message"
            title="Delete message"
        >
            <TrashIcon/>
        </button>
    );
}

export default MessageDeleteButton;
