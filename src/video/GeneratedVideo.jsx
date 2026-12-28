import {useEffect, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {ArrowDownTrayIcon, ShareIcon} from '@heroicons/react/20/solid';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../media/MediaActions.jsx';
import {mediaShapeOfSize} from '../media/mediaShape.js';
import useVideoStatus from '../hooks/useVideoStatus.js';
import useSignedInUserId from '../hooks/useSignedInUserId.js';
import ShareMediaDialog from '../mediashare/ShareMediaDialog.jsx';
import {MEDIA_SHARE_KINDS} from '../service/MediaShareService.js';
import {
    VIDEO_COMPLETED,
    VIDEO_FAILED,
    estimatedMinutes,
    fetchVideoBlob,
    isVideoPending,
    videoErrorMessage,
} from '../service/VideoGenerationService.js';
import ProgressBar from '../common/ProgressBar.jsx';
import './GeneratedVideo.css';

function downloadFileName(prompt, videoId) {
    const promptSlug = (prompt || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);
    const idSuffix = (videoId || '').slice(0, 8);

    return promptSlug ? `${promptSlug}-${idSuffix}.mp4` : `generated-video-${idSuffix}.mp4`;
}

function elapsedText(createdIso) {
    const created = createdIso ? Date.parse(createdIso) : NaN;

    if (!Number.isFinite(created)) {
        return null;
    }

    const minutes = Math.max(0, Math.floor((Date.now() - created) / 60000));

    return minutes < 1 ? 'started just now' : `started ${minutes} min ago`;
}

/**
 * One video: a pending card while it renders (with how long it should take), the reason when it
 * failed, and a player once it is ready. The clip is fetched with the user's credentials as a blob
 * only when it scrolls into view, the same lazy load generated images use.
 */
function GeneratedVideo({video}) {
    const current = useVideoStatus(video);
    const [isVisible, setIsVisible] = useState(typeof IntersectionObserver === 'undefined');
    const [objectUrl, setObjectUrl] = useState(/** @type {string | null} */ (null));
    const [loadError, setLoadError] = useState(false);
    const [isShareOpen, setIsShareOpen] = useState(false);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);
    const signedInUserId = useSignedInUserId();
    const [, setTick] = useState(0);
    const frameRef = useRef(null);

    const pending = isVideoPending(current);
    const completed = current?.status === VIDEO_COMPLETED;
    const failed = current?.status === VIDEO_FAILED;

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

    /* Refresh "started N min ago" while it renders. */
    useEffect(() => {
        if (!pending) {
            return undefined;
        }

        const interval = setInterval(() => setTick((tick) => tick + 1), 30000);

        return () => clearInterval(interval);
    }, [pending]);

    useEffect(() => {
        if (!completed || !isVisible || !current?.videoId) {
            return undefined;
        }

        const controller = new AbortController();
        let createdUrl = null;

        fetchVideoBlob(current.videoId, controller.signal)
            .then((blob) => {
                createdUrl = URL.createObjectURL(blob);
                setObjectUrl(createdUrl);
            })
            .catch((caughtError) => {
                if (caughtError?.name === 'AbortError') {
                    return;
                }

                log.error('[GeneratedVideo] Failed to load video', current.videoId, caughtError);
                setLoadError(true);
            });

        return () => {
            controller.abort();

            if (createdUrl) {
                URL.revokeObjectURL(createdUrl);
            }
        };
    }, [completed, isVisible, current?.videoId]);

    if (!current?.videoId) {
        return null;
    }

    const {orientation, frameStyle} = mediaShapeOfSize(current.size);
    const lengthText = Number.isFinite(current.seconds) ? `${current.seconds} s video` : 'Video';
    const detailsId = `generated-video-details-${current.videoId}`;
    const detailRows = [
        current.prompt && {label: 'Prompt', value: current.prompt, copyText: current.prompt, prose: true},
        current.revisedPrompt && current.revisedPrompt !== current.prompt
            && {label: 'Revised', value: current.revisedPrompt, copyText: current.revisedPrompt, prose: true},
        Number.isFinite(current.seconds) && {label: 'Length', value: `${current.seconds} s`},
        current.size && {label: 'Size', value: current.size},
    ].filter(Boolean);

    return (
        <div className="generated-video" data-status={current.status} data-orientation={orientation}>
            <div className="generated-video-frame" style={frameStyle} ref={frameRef}>
                {pending && (
                    <div className="generated-video-status" role="status">
                        <span className="generated-video-status-title">Generating {lengthText.toLowerCase()}…</span>
                        <div className="generated-video-progress">
                            <ProgressBar percent={current.progress} label={current.progressMessage || 'Starting'}/>
                        </div>
                        <span className="generated-video-status-detail">
                            Usually about {estimatedMinutes(current.seconds)} min
                            {elapsedText(current.created) ? ` · ${elapsedText(current.created)}` : ''}
                        </span>
                    </div>
                )}
                {failed && (
                    <div className="generated-video-status generated-video-status--error" role="alert">
                        {videoErrorMessage(current.errorCode)}
                    </div>
                )}
                {completed && objectUrl && (
                    <video className="generated-video-player" src={objectUrl} controls playsInline preload="metadata"
                           aria-label={current.prompt || 'Generated video'}/>
                )}
                {completed && !objectUrl && !loadError && (
                    <div className="generated-video-status" role="status">
                        <span className="generated-video-spinner" aria-label="Loading video"/>
                    </div>
                )}
                {completed && loadError && (
                    <div className="generated-video-status generated-video-status--error" role="alert">
                        This video is no longer available.
                    </div>
                )}
            </div>
            {completed && objectUrl && (
                <MediaActions>
                    <MediaAction
                        icon={ArrowDownTrayIcon}
                        label="Download"
                        href={objectUrl}
                        download={downloadFileName(current.prompt, current.videoId)}
                    />
                    {current.userId && current.userId === signedInUserId && (
                        <MediaAction icon={ShareIcon} label="Share" onClick={() => setIsShareOpen(true)}/>
                    )}
                    {detailRows.length > 0 && (
                        <MediaDetailsToggle
                            open={isDetailsOpen}
                            onToggle={() => setIsDetailsOpen((previousValue) => !previousValue)}
                            controls={detailsId}
                        />
                    )}
                </MediaActions>
            )}
            {completed && objectUrl && isDetailsOpen && detailRows.length > 0 && (
                <MediaDetails id={detailsId} rows={detailRows}/>
            )}
            {isShareOpen && (
                <ShareMediaDialog
                    kind={MEDIA_SHARE_KINDS.VIDEO}
                    mediaId={current.videoId}
                    onClose={() => setIsShareOpen(false)}
                />
            )}
        </div>
    );
}

GeneratedVideo.propTypes = {
    video: PropTypes.shape({
        videoId: PropTypes.string,
        userId: PropTypes.string,
        prompt: PropTypes.string,
        revisedPrompt: PropTypes.string,
        seconds: PropTypes.number,
        size: PropTypes.string,
    }).isRequired,
};

export default GeneratedVideo;
