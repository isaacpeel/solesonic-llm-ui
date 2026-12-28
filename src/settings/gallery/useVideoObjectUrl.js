import {useEffect, useState} from "react";
import log from "loglevel";

import {
    fetchVideoBlob,
    fetchVideoBlobAdmin,
    fetchVideoThumbnailBlob,
    fetchVideoThumbnailBlobAdmin
} from "../../service/VideoGenerationService.js";
import {fetchModel3dThumbnail, fetchModel3dThumbnailAdmin} from "../../service/Model3dService.js";

function useAuthorizedBlobUrl(videoId, fetchBlob, enabled, label) {
    const [state, setState] = useState({videoId: null, objectUrl: null, error: false});

    useEffect(() => {
        if (!videoId || !enabled) {
            return undefined;
        }

        const controller = new AbortController();
        let createdUrl = null;

        fetchBlob(videoId, controller.signal)
            .then((blob) => {
                createdUrl = URL.createObjectURL(blob);
                setState({videoId, objectUrl: createdUrl, error: false});
            })
            .catch((caughtError) => {
                if (caughtError?.name === "AbortError") {
                    return;
                }

                log.warn(`[useVideoObjectUrl] Failed to load ${label}`, videoId, caughtError);
                setState({videoId, objectUrl: null, error: true});
            });

        return () => {
            controller.abort();

            if (createdUrl) {
                URL.revokeObjectURL(createdUrl);
            }
        };
    }, [videoId, fetchBlob, enabled, label]);

    const current = state.videoId === videoId;

    return {
        objectUrl: current ? state.objectUrl : null,
        error: current && state.error,
        loading: Boolean(videoId) && enabled && !current
    };
}

/*
 * A clip is tens of megabytes, so it is fetched only when it is actually shown, and its blob URL
 * is revoked as soon as it is not.
 */
function useVideoObjectUrl(videoId, {admin = false, enabled = true} = {}) {
    return useAuthorizedBlobUrl(videoId, admin ? fetchVideoBlobAdmin : fetchVideoBlob, enabled, "video");
}

export function useVideoThumbnailUrl(videoId, {admin = false, enabled = true} = {}) {
    return useAuthorizedBlobUrl(videoId, admin ? fetchVideoThumbnailBlobAdmin : fetchVideoThumbnailBlob, enabled, "video thumbnail");
}

export function useModel3dThumbnailUrl(modelId, {admin = false, enabled = true} = {}) {
    return useAuthorizedBlobUrl(modelId, admin ? fetchModel3dThumbnailAdmin : fetchModel3dThumbnail, enabled, "3D model thumbnail");
}

export default useVideoObjectUrl;
