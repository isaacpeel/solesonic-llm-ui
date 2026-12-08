import {useState} from 'react';
import PropTypes from 'prop-types';
import GeneratedImage from '../../image/GeneratedImage.jsx';
import AnimateImage from '../../video/AnimateImage.jsx';
import './MessageGeneratedImages.css';

function MessageGeneratedImage({image, onExpand, messageId}) {
    const [isAnimateOpen, setIsAnimateOpen] = useState(false);

    return (
        <div className="message-generated-image">
            <GeneratedImage
                image={image}
                onExpand={onExpand}
                onAnimate={messageId ? () => setIsAnimateOpen(true) : undefined}
            />
            {messageId && (
                <AnimateImage
                    image={image}
                    messageId={messageId}
                    isOpen={isAnimateOpen}
                    onClose={() => setIsAnimateOpen(false)}
                />
            )}
        </div>
    );
}

MessageGeneratedImage.propTypes = {
    image: PropTypes.shape({imageId: PropTypes.string}).isRequired,
    onExpand: PropTypes.func,
    messageId: PropTypes.string,
};

function MessageGeneratedImages({images, onExpand, messageId}) {
    const imageList = Array.isArray(images) ? images : [];

    if (imageList.length === 0) {
        return null;
    }

    return (
        <div className="message-generated-images">
            {imageList.map((image) => (
                <MessageGeneratedImage key={image.imageId} image={image} onExpand={onExpand} messageId={messageId}/>
            ))}
        </div>
    );
}

MessageGeneratedImages.propTypes = {
    images: PropTypes.arrayOf(PropTypes.object),
    onExpand: PropTypes.func,
    messageId: PropTypes.string,
};

export default MessageGeneratedImages;
