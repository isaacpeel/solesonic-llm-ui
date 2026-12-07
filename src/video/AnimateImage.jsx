import {useState} from 'react';
import GeneratedVideo from './GeneratedVideo.jsx';
import {startErrorMessage, startVideo} from '../service/VideoGenerationService.js';
import './AnimateImage.css';

const DEFAULT_SECONDS = 5;
const MAX_SECONDS = 120;

/**
 * "Animate" under a generated image: describe the motion, pick a length, and the image becomes the
 * video's first frame. Started under the image's message, so the video is also there after a reload;
 * until then it is shown right here.
 */
function AnimateImage({image, messageId}) {
    const [isOpen, setIsOpen] = useState(false);
    const [prompt, setPrompt] = useState('');
    const [seconds, setSeconds] = useState(DEFAULT_SECONDS);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState(/** @type {string | null} */ (null));
    const [videos, setVideos] = useState(/** @type {Array<object>} */ ([]));

    if (!image?.imageId) {
        return null;
    }

    const validSeconds = Number.isInteger(seconds) && seconds >= 1 && seconds <= MAX_SECONDS;

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!prompt.trim() || !validSeconds || submitting) {
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            const video = await startVideo({prompt: prompt.trim(), seconds, referenceImageId: image.imageId, chatMessageId: messageId});

            setVideos((previous) => [...previous, video]);
            setIsOpen(false);
            setPrompt('');
        } catch (caughtError) {
            setError(startErrorMessage(caughtError));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="animate-image">
            {!isOpen && (
                <button type="button" className="animate-image-toggle" onClick={() => setIsOpen(true)}>
                    Animate
                </button>
            )}
            {isOpen && (
                <form className="animate-image-form" onSubmit={handleSubmit}>
                    <label className="animate-image-label" htmlFor={`animate-prompt-${image.imageId}`}>
                        Describe the motion
                    </label>
                    <textarea
                        id={`animate-prompt-${image.imageId}`}
                        className="animate-image-prompt"
                        rows={2}
                        value={prompt}
                        placeholder="She turns toward the camera and smiles; the wind moves her hair"
                        onChange={(event) => setPrompt(event.target.value)}
                    />
                    <div className="animate-image-row">
                        <label className="animate-image-label" htmlFor={`animate-seconds-${image.imageId}`}>Seconds</label>
                        <input
                            id={`animate-seconds-${image.imageId}`}
                            className="animate-image-seconds"
                            type="number"
                            min={1}
                            max={MAX_SECONDS}
                            value={Number.isFinite(seconds) ? seconds : ''}
                            onChange={(event) => setSeconds(Number.parseInt(event.target.value, 10))}
                        />
                        <button type="submit" className="animate-image-submit" disabled={!prompt.trim() || !validSeconds || submitting}>
                            {submitting ? 'Starting…' : 'Start'}
                        </button>
                        <button type="button" className="animate-image-cancel" onClick={() => setIsOpen(false)} disabled={submitting}>
                            Cancel
                        </button>
                    </div>
                </form>
            )}
            {error && <div className="animate-image-error" role="alert">{error}</div>}
            {videos.map((video) => (
                <GeneratedVideo key={video.videoId} video={video}/>
            ))}
        </div>
    );
}

export default AnimateImage;
