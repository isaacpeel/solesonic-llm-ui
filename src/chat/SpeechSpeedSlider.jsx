import {useSpeechPreferences} from '../context/useSpeechPreferences.jsx';
import './SpeechSpeedSlider.css';

function SpeechSpeedSlider({id}) {
    const {speed, setSpeed} = useSpeechPreferences();

    return (
        <div className="speech-speed-slider">
            <input
                id={id}
                type="range"
                min="0.5"
                max="1.5"
                step="0.05"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
                aria-label="Speech speed"
                aria-valuetext={`${speed} times`}
            />
            <span className="speech-speed-value" aria-hidden="true">{speed.toFixed(2)}×</span>
        </div>
    );
}

export default SpeechSpeedSlider;
