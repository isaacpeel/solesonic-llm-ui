import GeneratedImage from '../../image/GeneratedImage.jsx';
import AnimateImage from '../../video/AnimateImage.jsx';
import './MessageGeneratedImages.css';

/*
 * Images attached to an assistant turn. The turn is already persisted, so the only actions
 * are the ones GeneratedImage renders for itself, and "Animate", which turns an image into a
 * video under the same message (only once the message has an id to put it under).
 */
function MessageGeneratedImages({images, onExpand, messageId}) {
    const imageList = Array.isArray(images) ? images : [];

    if (imageList.length === 0) {
        return null;
    }

    return (
        <div className="message-generated-images">
            {imageList.map((image) => (
                <div key={image.imageId} className="message-generated-image">
                    <GeneratedImage image={image} onExpand={onExpand}/>
                    {messageId && <AnimateImage image={image} messageId={messageId}/>}
                </div>
            ))}
        </div>
    );
}

export default MessageGeneratedImages;
