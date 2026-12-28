import {useCallback, useEffect, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import {ArrowsPointingOutIcon, FilmIcon, ShareIcon} from '@heroicons/react/20/solid';
import useGeneratedImageUrl from '../hooks/useGeneratedImageUrl.js';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../media/MediaActions.jsx';
import {mediaShape} from '../media/mediaShape.js';
import useSignedInUserId from '../hooks/useSignedInUserId.js';
import ShareMediaDialog from '../mediashare/ShareMediaDialog.jsx';
import {MEDIA_SHARE_KINDS} from '../service/MediaShareService.js';
import './GeneratedImage.css';

function buildDownloadFileName(prompt, imageId) {
    const promptSlug = (prompt || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);

    const idSuffix = (imageId || '').slice(0, 8);

    if (!promptSlug) {
        return `generated-image-${idSuffix || 'png'}.png`;
    }

    return idSuffix ? `${promptSlug}-${idSuffix}.png` : `${promptSlug}.png`;
}

/**
 * The single rendering path for a generated image — used by the explicit generation panel
 * today and by assistant turns once agentic generation ships, so both look identical.
 *
 * `onExpand` is optional: the "Full size" action only appears when a caller can host the
 * lightbox it hands the loaded bytes to.
 */
function GeneratedImage({image, onExpand, onAnimate}) {
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === 'undefined');
    const [isMetadataOpen, setIsMetadataOpen] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const signedInUserId = useSignedInUserId();
    const frameRef = useRef(null);

    const {objectUrl, loading, error} = useGeneratedImageUrl(image?.imageId, {deferred: !isVisible});

    /* §7.8 — scrollback images fetch their bytes only once they are about to be seen. */
    useEffect(() => {
        if (isVisible || !frameRef.current) {
            return undefined;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setIsVisible(true);
            }
        }, {rootMargin: '200px'});

        observer.observe(frameRef.current);

        return () => observer.disconnect();
    }, [isVisible]);

    const handleExpand = useCallback(() => {
        if (!objectUrl || !onExpand) {
            return;
        }

        /*
         * The lightbox is shared with chat attachments, so the image is handed over in that
         * shape — the prompt reads as the caption there.
         */
        onExpand({
            objectUrl,
            description: image?.prompt,
            fileName: buildDownloadFileName(image?.prompt, image?.imageId),
        });
    }, [image?.imageId, image?.prompt, objectUrl, onExpand]);

    if (!image?.imageId) {
        return null;
    }

    const {orientation, frameStyle} = mediaShape(image.width, image.height);
    const altText = image.prompt || 'Generated image';
    const canShare = Boolean(image.userId) && image.userId === signedInUserId && !error;
    const present = (value) => value !== null && value !== undefined;
    const detailsId = `generated-image-metadata-${image.imageId}`;
    const detailRows = [
        image.prompt && {label: 'Prompt', copyText: image.prompt},
        image.width && image.height && {label: 'Size', value: `${image.width}×${image.height}`},
        present(image.steps) && {label: 'Steps', value: image.steps},
        present(image.elapsedSeconds) && {label: 'Elapsed', value: `${image.elapsedSeconds}s`},
    ].filter(Boolean);

    return (
        <div className="generated-image" data-orientation={orientation}>
            <div className="generated-image-frame" style={frameStyle} ref={frameRef}>
                {objectUrl && (
                    <img
                        className="generated-image-picture"
                        src={objectUrl}
                        alt={altText}
                        loading="lazy"
                    />
                )}

                {loading && (
                    <div className="generated-image-frame-status" role="status">
                        <span className="generated-image-spinner" aria-label="Loading image"/>
                    </div>
                )}

                {error && (
                    <div className="generated-image-frame-status generated-image-frame-status--error">
                        <span className="generated-image-unavailable-text">
                            {error === 'missing' ? 'This image is no longer available.' : 'This image could not be loaded.'}
                        </span>
                    </div>
                )}
            </div>

            <MediaActions>
                {onExpand && (
                    <MediaAction icon={ArrowsPointingOutIcon} label="Full size" onClick={handleExpand} disabled={!objectUrl}/>
                )}
                {canShare && <MediaAction icon={ShareIcon} label="Share" onClick={() => setIsShareOpen(true)}/>}
                {onAnimate && !error && <MediaAction icon={FilmIcon} label="Animate" onClick={onAnimate}/>}
                {detailRows.length > 0 && (
                    <MediaDetailsToggle
                        open={isMetadataOpen}
                        onToggle={() => setIsMetadataOpen((previousValue) => !previousValue)}
                        controls={detailsId}
                    />
                )}
            </MediaActions>

            {detailRows.length > 0 && isMetadataOpen && <MediaDetails id={detailsId} rows={detailRows}/>}

            {isShareOpen && (
                <ShareMediaDialog
                    kind={MEDIA_SHARE_KINDS.IMAGE}
                    mediaId={image.imageId}
                    onClose={() => setIsShareOpen(false)}
                />
            )}
        </div>
    );
}

GeneratedImage.propTypes = {
    image: PropTypes.shape({
        imageId: PropTypes.string,
        userId: PropTypes.string,
        prompt: PropTypes.string,
        seed: PropTypes.number,
        width: PropTypes.number,
        height: PropTypes.number,
        steps: PropTypes.number,
        elapsedSeconds: PropTypes.number,
    }),
    onExpand: PropTypes.func,
    onAnimate: PropTypes.func,
};

export default GeneratedImage;