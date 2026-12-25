import './SoundBlockedButton.css';

function SoundBlockedButton({blockedSound, onPlay, label}) {
    if (!blockedSound) {
        return null;
    }

    const soundLabel = blockedSound.cue === 'theme' ? 'Play theme' : 'Play sound';

    return (
        <button type="button" className="sound-blocked-button" onClick={onPlay}>
            <span aria-hidden="true">🔊</span>
            <span>{label ?? soundLabel}</span>
        </button>
    );
}

export default SoundBlockedButton;
