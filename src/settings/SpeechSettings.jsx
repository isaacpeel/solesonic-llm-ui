import {useSpeechPreferences} from '../context/useSpeechPreferences.jsx';
import {unlockSpeechPlayer} from '../hooks/useSpeechPlayer.js';
import SpeechSpeedSlider from '../chat/SpeechSpeedSlider.jsx';

const SpeechSettings = () => {
    const {autoSpeak, setAutoSpeak} = useSpeechPreferences();

    const handleToggle = (event) => {
        const enabled = event.target.checked;

        if (enabled) {
            unlockSpeechPlayer();
        }

        void setAutoSpeak(enabled);
    };

    return (
        <>
            <div className="general-settings-profile-row">
                <label className="general-settings-profile-label" htmlFor="auto-speak-setting-toggle">Auto-speak replies</label>
                <div className="general-settings-profile-value">
                    <input
                        id="auto-speak-setting-toggle"
                        type="checkbox"
                        checked={autoSpeak}
                        onChange={handleToggle}
                    />
                </div>
            </div>
            <div className="general-settings-profile-row">
                <label className="general-settings-profile-label" htmlFor="speech-speed-setting">Speech speed</label>
                <div className="general-settings-profile-value">
                    <SpeechSpeedSlider id="speech-speed-setting"/>
                </div>
            </div>
        </>
    );
};

export default SpeechSettings;
