import {useEffect, useState} from "react";
import PropTypes from "prop-types";
import log from "loglevel";

import useGeneratedImageUrl from "../../hooks/useGeneratedImageUrl.js";
import attachmentService from "../../service/AttachmentService.js";

function useAttachmentUrl(attachmentId) {
    const [state, setState] = useState({attachmentId: null, objectUrl: null, error: false});

    useEffect(() => {
        if (!attachmentId) {
            return undefined;
        }

        let active = true;
        let createdUrl = null;

        attachmentService.fetchAttachmentBlob(attachmentId)
            .then((blob) => {
                if (!active) {
                    return;
                }

                createdUrl = URL.createObjectURL(blob);
                setState({attachmentId, objectUrl: createdUrl, error: false});
            })
            .catch((caughtError) => {
                log.warn('[VideoReferences] Failed to load reference attachment', attachmentId, caughtError);

                if (active) {
                    setState({attachmentId, objectUrl: null, error: true});
                }
            });

        return () => {
            active = false;

            if (createdUrl) {
                URL.revokeObjectURL(createdUrl);
            }
        };
    }, [attachmentId]);

    const current = state.attachmentId === attachmentId;

    return {
        objectUrl: current ? state.objectUrl : null,
        loading: Boolean(attachmentId) && !current,
        error: current && state.error
    };
}

function ReferenceThumbnail({objectUrl, loading, error, label}) {
    if (objectUrl) {
        return (
            <a className="media-viewer-reference" href={objectUrl} target="_blank" rel="noopener noreferrer"
               title={`Open ${label} full size`} aria-label={`Open ${label} full size`}>
                <img src={objectUrl} alt={label}/>
            </a>
        );
    }

    return (
        <span className="media-viewer-reference" role={loading ? "status" : undefined}>
            {loading ? "Loading…" : error ? "No longer available" : null}
        </span>
    );
}

ReferenceThumbnail.propTypes = {
    objectUrl: PropTypes.string,
    loading: PropTypes.bool,
    error: PropTypes.oneOfType([PropTypes.bool, PropTypes.string]),
    label: PropTypes.string.isRequired
};

function VideoReferences({admin, referenceImageId, referenceAttachmentId}) {
    const generatedImage = useGeneratedImageUrl(referenceImageId, {admin});
    const attachment = useAttachmentUrl(referenceAttachmentId);

    if (!referenceImageId && !referenceAttachmentId) {
        return null;
    }

    return (
        <section className="media-viewer-section" aria-label="Reference images">
            <h4 className="media-viewer-section-title">Reference images</h4>
            <div className="media-viewer-reference-list">
                {referenceImageId && <ReferenceThumbnail {...generatedImage} label="reference image"/>}
                {referenceAttachmentId && <ReferenceThumbnail {...attachment} label="uploaded reference image"/>}
            </div>
        </section>
    );
}

VideoReferences.propTypes = {
    admin: PropTypes.bool,
    referenceImageId: PropTypes.string,
    referenceAttachmentId: PropTypes.string
};

export default VideoReferences;
