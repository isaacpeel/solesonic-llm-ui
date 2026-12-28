import {useEffect, useRef, useState} from "react";
import PropTypes from "prop-types";
import {FiAlertCircle, FiBox, FiFilm, FiPlay} from "react-icons/fi";

import useGeneratedImageUrl from "../../hooks/useGeneratedImageUrl.js";
import {useModel3dThumbnailUrl, useVideoThumbnailUrl} from "./useVideoObjectUrl.js";
import {isVideoPending, VIDEO_FAILED} from "../../service/VideoGenerationService.js";
import {isModel3dPending, MODEL_3D_COMPLETED, MODEL_3D_FAILED} from "../../service/Model3dService.js";
import {mediaLabel, MEDIA_KINDS, MEDIA_NOUNS} from "./mediaItems.js";

/*
 * A video tile shows the still the video service made of the clip. Until there is one (still
 * rendering, failed, or the still could not be had) it shows the image the video was animated from,
 * if any. A 3D model's tile shows a still of it, or without one an icon and always its title.
 */
function MediaTile({item, admin, onOpen}) {
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === "undefined");
    const tileRef = useRef(null);

    const isVideo = item.kind === MEDIA_KINDS.VIDEO;
    const isModel = item.kind === MEDIA_KINDS.MODEL_3D;
    const thumbnail = useVideoThumbnailUrl(isVideo ? item.id : null, {
        admin,
        enabled: isVisible && Boolean(item.thumbnailUrl)
    });
    const modelThumbnail = useModel3dThumbnailUrl(isModel ? item.id : null, {
        admin,
        enabled: isVisible && item.status === MODEL_3D_COMPLETED
    });
    const thumbnailMissing = !item.thumbnailUrl || thumbnail.error;
    const videoPictureId = thumbnailMissing ? item.referenceImageId : null;
    const imagePictureId = isModel ? null : item.id;
    const pictureId = isVideo ? videoPictureId : imagePictureId;
    const picture = useGeneratedImageUrl(pictureId, {admin, deferred: !isVisible});
    const objectUrl = thumbnail.objectUrl ?? modelThumbnail.objectUrl ?? picture.objectUrl;
    const loading = thumbnail.loading || modelThumbnail.loading || picture.loading;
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

    const pending = (isVideo && isVideoPending(item)) || (isModel && isModel3dPending(item));
    const failed = (isVideo && item.status === VIDEO_FAILED) || (isModel && item.status === MODEL_3D_FAILED);

    return (
        <button
            type="button"
            ref={tileRef}
            className={`media-tile ${isModel && !objectUrl ? "media-tile--captioned" : ""}`}
            onClick={onOpen}
            aria-label={`Open ${MEDIA_NOUNS[item.kind]} ${label}`}
            title={label}
        >
            {objectUrl && <img className="media-tile-picture" src={objectUrl} alt="" loading="lazy"/>}

            {!objectUrl && loading && <span className="media-tile-spinner" aria-hidden="true"/>}

            {!objectUrl && !loading && isVideo && <FiFilm className="media-tile-placeholder-icon" aria-hidden="true"/>}

            {!objectUrl && !loading && isModel && <FiBox className="media-tile-placeholder-icon" aria-hidden="true"/>}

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

            {isModel && (
                <span className="media-tile-badge">
                    <FiBox aria-hidden="true"/> 3D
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
