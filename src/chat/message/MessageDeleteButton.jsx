import {TrashIcon, XMarkIcon} from '@heroicons/react/20/solid';
import './MessageDeleteButton.css';

function MessageDeleteButton({open = false, onDelete}) {
    return (
        <button
            type="button"
            className="message-delete-button"
            onClick={onDelete}
            aria-label={open ? "Keep message" : "Delete message"}
            title={open ? "Keep message" : "Delete message"}
        >
            {open ? <XMarkIcon/> : <TrashIcon/>}
        </button>
    );
}

export default MessageDeleteButton;
