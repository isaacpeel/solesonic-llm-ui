import "./MessageFooter.css";
import MessageResponseMetadata from "./MessageResponseMetadata.jsx";
import MessageCopyButton from "./MessageCopyButton.jsx";
import MessageDeleteButton from "./MessageDeleteButton.jsx";

/* The newest reply's speed is shown in the composer instead, so its footer leaves it out. */
function MessageFooter({message, showResponseMetadata = true, showCopy = true, onDelete}) {
    return (
        <div className="message-actions">
            {showResponseMetadata && <MessageResponseMetadata responseMetadata={message.responseMetadata}/>}
            <div className="message-actions-buttons">
                {showCopy && <MessageCopyButton text={message.text}/>}
                {onDelete && <MessageDeleteButton onDelete={() => onDelete(message)}/>}
            </div>
        </div>
    );
}

export default MessageFooter;
