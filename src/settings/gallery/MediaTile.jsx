import {useEffect, useRef, useState} from "react";
import PropTypes from "prop-types";
import {FiAlertCircle, FiFilm, FiPlay} from "react-icons/fi";

import useGeneratedImageUrl from "../../hooks/useGeneratedImageUrl.js";
import {useVideoThumbnailUrl} from "./useVideoObjectUrl.js";
import {isVideoPending, VIDEO_FAILED} from "../../service/VideoGenerationService.js";
import {mediaLabel, MEDIA_KINDS} from "./mediaItems.js";

/*
 * A video tile shows the still the video service made of the clip. Until there is one (still
 * rendering, failed, or the still could not be had) it shows the image the video was animated from,
 * if any.
 */
function MediaTile({item, admin, onOpen}) {
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === "undefined");
    const tileRef = useRef(null);

    const isVideo = item.kind === MEDIA_KINDS.VIDEO;
    const thumbnail = useVideoThumbnailUrl(isVideo ? item.id : null, {
        admin,
        enabled: isVisible && Boolean(item.thumbnailUrl)
    });
    const thumbnailMissing = !item.thumbnailUrl || thumbnail.error;
    const pictureId = isVideo ? (thumbnailMissing ? item.referenceImageId : null) : item.id;
    const picture = useGeneratedImageUrl(pictureId, {admin, deferred: !isVisible});
    const objectUrl = thumbnail.objectUrl ?? picture.objectUrl;
    const loading = thumbnail.loading || picture.loading;
    const error = picture.error;
    const label = mediaLabel(item);

    useEffect(() => {
        if (isVisible || !tileRef.current) {
            return undefined;
        }

        const observer = new IntersectionObserver((entries) => {
            if (entries.some((entry) => entry.isIntersecting)) {
                setIsVisible(true);
            }
        }, {rootMargin: "200px"});

        observer.observe(tileRef.current);

        return () => observer.disconnect();
    }, [isVisible]);

    const pending = isVideo && isVideoPending(item);
    const failed = isVideo && item.status === VIDEO_FAILED;

    return (
        <button
            type="button"
            ref={tileRef}
            className="media-tile"
            onClick={onOpen}
            aria-label={`Open ${isVideo ? "video" : "image"} ${label}`}
            title={label}
        >
            {objectUrl && <img className="media-tile-picture" src={objectUrl} alt="" loading="lazy"/>}

            {!objectUrl && loading && <span className="media-tile-spinner" aria-hidden="true"/>}

            {!objectUrl && !loading && isVideo && <FiFilm className="media-tile-placeholder-icon" aria-hidden="true"/>}

            {!objectUrl && !loading && !isVideo && error && (
                <span className="media-tile-status media-tile-status--error">
                    {error === "missing" ? "No longer available" : "Could not load"}
                </span>
            )}

            {isVideo && (
                <span className="media-tile-badge">
                    <FiPlay aria-hidden="true"/>
                    {Number.isFinite(item.seconds) ? `${item.seconds}s` : "Video"}
                </span>
            )}

            {pending && <span className="media-tile-status">Generating…</span>}

            {failed && (
                <span className="media-tile-status media-tile-status--error">
                    <FiAlertCircle aria-hidden="true"/> Failed
                </span>
            )}

            <span className="media-tile-caption">
                <span className="media-tile-caption-title">{label}</span>
                {admin && item.userId && (
                    <span className="media-tile-caption-owner">{item.username || item.userId}</span>
                )}
            </span>
        </button>
    );
}

MediaTile.propTypes = {
    item: PropTypes.shape({
        key: PropTypes.string.isRequired,
        kind: PropTypes.string.isRequired,
        id: PropTypes.string.isRequired,
        referenceImageId: PropTypes.string,
        thumbnailUrl: PropTypes.string,
        seconds: PropTypes.number,
        status: PropTypes.string,
        userId: PropTypes.string,
        username: PropTypes.string
    }).isRequired,
    admin: PropTypes.bool,
    onOpen: PropTypes.func.isRequired
};

export default MediaTile;
