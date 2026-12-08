import {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router';
import log from 'loglevel';

import mediaShareService, {MEDIA_SHARE_KINDS} from '../service/MediaShareService.js';
import {downloadFileName} from '../settings/gallery/mediaActions.js';
import './SharedMediaScreen.css';

const useShareBlobUrl = (shareId, fetchBlob, enabled) => {
    const [state, setState] = useState({key: null, objectUrl: null, error: false});
    const key = enabled ? shareId : null;

    useEffect(() => {
        if (!key) {
            return undefined;
        }

        const controller = new AbortController();
        let createdUrl = null;

        fetchBlob(key, controller.signal)
            .then((blob) => {
                createdUrl = URL.createObjectURL(blob);
                setState({key, objectUrl: createdUrl, error: false});
            })
            .catch((caughtError) => {
                if (caughtError?.name !== 'AbortError') {
                    log.warn('[SharedMediaScreen] Could not load shared media', key, caughtError);
                    setState({key, objectUrl: null, error: true});
                }
            });

        return () => {
            controller.abort();

            if (createdUrl) {
                URL.revokeObjectURL(createdUrl);
            }
        };
    }, [key, fetchBlob]);

    const current = state.key === key;

    return {objectUrl: current ? state.objectUrl : null, error: current && state.error, loading: Boolean(key) && !current};
};

function SharedMediaScreen() {
    const {shareId} = useParams();
    const [loaded, setLoaded] = useState({shareId: null, share: null, notFound: false});

    useEffect(() => {
        const controller = new AbortController();

        mediaShareService.get(shareId, {signal: controller.signal})
            .then((share) => setLoaded({shareId, share, notFound: false}))
            .catch((caughtError) => {
                if (caughtError?.name !== 'AbortError') {
                    log.warn('[SharedMediaScreen] Could not load the share', shareId, caughtError);
                    setLoaded({shareId, share: null, notFound: true});
                }
            });

        return () => controller.abort();
    }, [shareId]);

    const current = loaded.shareId === shareId;
    const share = current ? loaded.share : null;
    const notFound = current && loaded.notFound;

    const isVideo = share?.kind === MEDIA_SHARE_KINDS.VIDEO;
    const media = useShareBlobUrl(shareId, mediaShareService.fetchContentBlob, Boolean(share));
    const poster = useShareBlobUrl(shareId, mediaShareService.fetchThumbnailBlob, Boolean(share) && isVideo);

    if (notFound) {
        return (
            <div className="shared-media-screen">
                <p className="shared-media-notice shared-media-notice--error" role="alert">
                    This shared item isn&apos;t available to you. It may have been revoked or deleted, or shared with someone else.
                </p>
                <Link to="/">Back to chat</Link>
            </div>
        );
    }

    if (!share) {
        return (
            <div className="shared-media-screen">
                <span className="shared-media-spinner" role="status" aria-label="Loading"/>
            </div>
        );
    }

    const noun = isVideo ? 'video' : 'image';
    const title = share.name || `Shared ${noun}`;
    const byline = share.sharedByMe
        ? `You shared this ${noun} with ${share.recipientUsername || 'someone'}`
        : `${share.ownerUsername || 'Someone'} shared this ${noun} with you`;
    const downloadItem = {id: share.mediaId, kind: isVideo ? 'video' : 'image', name: share.name, contentType: share.contentType};

    return (
        <div className="shared-media-screen">
            <header className="shared-media-header">
                <h2 className="shared-media-title">{title}</h2>
                <p className="shared-media-byline">{byline}</p>
            </header>

            <div className="shared-media-stage">
                {media.objectUrl && (isVideo ? (
                    <video
                        className="shared-media-content"
                        src={media.objectUrl}
                        poster={poster.objectUrl ?? undefined}
                        controls
                        playsInline
                        preload="metadata"
                        aria-label={title}
                    />
                ) : (
                    <img className="shared-media-content" src={media.objectUrl} alt={title}/>
                ))}
                {media.loading && <span className="shared-media-spinner" role="status" aria-label={`Loading ${noun}`}/>}
                {media.error && (
                    <p className="shared-media-notice shared-media-notice--error" role="alert">
                        This {noun} could not be loaded.
                    </p>
                )}
            </div>

            {media.objectUrl && (
                <a className="shared-media-download" href={media.objectUrl} download={downloadFileName(downloadItem)}>
                    Download
                </a>
            )}
        </div>
    );
}

export default SharedMediaScreen;
