import {PauseIcon, PlayIcon, StopIcon} from '@heroicons/react/20/solid';
import SpeechSpeedSlider from './SpeechSpeedSlider.jsx';
import './SpeechBar.css';

export const isSpeechBarOpen = (player) => !!player.activeKey && !player.blocked;

function SpeechBar({player}) {
    if (!isSpeechBarOpen(player)) {
        return null;
    }

    const playLabel = player.paused ? 'Resume reading' : 'Pause reading';

    return (
        <div className="speech-bar" role="group" aria-label="Reading aloud">
            <button
                type="button"
                className="speech-bar-button"
                onClick={player.paused ? player.resume : player.pause}
                aria-label={playLabel}
                title={playLabel}
            >
                {player.paused ? <PlayIcon/> : <PauseIcon/>}
            </button>
            <button
                type="button"
                className="speech-bar-button"
                onClick={player.stop}
                aria-label="Stop reading aloud"
                title="Stop reading aloud"
            >
                <StopIcon/>
            </button>
            <SpeechSpeedSlider/>
        </div>
    );
}

export default SpeechBar;
