import "./MessageFooter.css";
import MessageResponseMetadata from "./MessageResponseMetadata.jsx";
import MessageCopyButton from "./MessageCopyButton.jsx";

/* The newest reply's speed is shown in the composer instead, so its footer leaves it out. */
function MessageFooter({message, showResponseMetadata = true}) {
    return (
        <div className="message-actions">
            {showResponseMetadata && <MessageResponseMetadata responseMetadata={message.responseMetadata}/>}
            <MessageCopyButton text={message.text}/>
        </div>
    );
}

export default MessageFooter;
