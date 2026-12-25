import {SpeakerWaveIcon, StopIcon} from '@heroicons/react/20/solid';
import './MessageSpeakButton.css';

function MessageSpeakButton({speaking = false, onToggle}) {
    const label = speaking ? 'Stop reading' : 'Read reply aloud';

    return (
        <button
            type="button"
            className={`message-speak-button${speaking ? ' message-speak-button--speaking' : ''}`}
            onClick={onToggle}
            aria-label={label}
            title={label}
        >
            {speaking ? <StopIcon/> : <SpeakerWaveIcon/>}
        </button>
    );
}

export default MessageSpeakButton;
