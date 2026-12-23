import './MessageResponseMetadata.css';

/* Floors rather than rounds, so the displayed figure never overstates the measured speed. */
function formatTokensPerSecond(tokensPerSecond) {
    return (Math.floor(tokensPerSecond * 10) / 10).toFixed(1);
}

/*
 * Shows the API's responseMetadata.tokensPerSecond as reported; the UI never derives a rate.
 * Nothing is shown when the API reported none, as for a reply that no model wrote.
 */
function MessageResponseMetadata({responseMetadata}) {
    const tokensPerSecond = responseMetadata?.tokensPerSecond;

    if (!Number.isFinite(tokensPerSecond)) {
        return null;
    }

    return (
        <span className="message-response-metadata">
            {formatTokensPerSecond(tokensPerSecond)} tok/s
        </span>
    );
}

export default MessageResponseMetadata;
