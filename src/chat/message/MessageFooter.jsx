import "./MessageFooter.css";
import MessageResponseMetadata from "./MessageResponseMetadata.jsx";
import MessageSpeakButton from "./MessageSpeakButton.jsx";
import MessageCopyButton from "./MessageCopyButton.jsx";
import MessageDeleteButton from "./MessageDeleteButton.jsx";
import MessageTraceLink from "./MessageTraceLink.jsx";

/* The newest reply's speed is shown in the composer instead, so its footer leaves it out. */
function MessageFooter({message, showResponseMetadata = true, showCopy = true, traceUrl, onDelete, deleteOpen = false, speaking = false, onToggleSpeech}) {
    return (
        <div className="message-actions">
            {showResponseMetadata && <MessageResponseMetadata responseMetadata={message.responseMetadata}/>}
            <div className="message-actions-buttons">
                {onToggleSpeech && <MessageSpeakButton speaking={speaking} onToggle={() => onToggleSpeech(message)}/>}
                {showCopy && <MessageCopyButton text={message.text}/>}
                {traceUrl && <MessageTraceLink url={traceUrl}/>}
                {onDelete && <MessageDeleteButton open={deleteOpen} onDelete={() => onDelete(message)}/>}
            </div>
        </div>
    );
}

export default MessageFooter;
