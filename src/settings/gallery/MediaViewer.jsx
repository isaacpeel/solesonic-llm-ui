import {useEffect, useRef, useState} from "react";
import {createPortal} from "react-dom";
import PropTypes from "prop-types";
import {
    FiBox,
    FiCheck,
    FiChevronLeft,
    FiChevronRight,
    FiDownload,
    FiEdit2,
    FiFilm,
    FiImage,
    FiInfo,
    FiShare2,
    FiTrash2,
    FiX
} from "react-icons/fi";
import log from "loglevel";

import useGeneratedImageUrl from "../../hooks/useGeneratedImageUrl.js";
import {isVideoPending, VIDEO_COMPLETED, VIDEO_FAILED, videoErrorMessage} from "../../service/VideoGenerationService.js";
import {isModel3dPending, model3dMadeAs, MODEL_3D_COMPLETED, MODEL_3D_FAILED, MODEL_3D_PART} from "../../service/Model3dService.js";
import {sizeText} from "../../model3d/dimensionLines.js";
import {downloadModel3d} from "../../model3d/downloadModel3d.js";
import Model3dPreview from "../../model3d/Model3dPreview.jsx";
import {handleDialogKeyDown} from "../../util/dialogFocus.js";
import useVideoObjectUrl, {useVideoThumbnailUrl} from "./useVideoObjectUrl.js";
import DeleteMediaDialog from "./DeleteMediaDialog.jsx";
import ShareMediaDialog from "../../mediashare/ShareMediaDialog.jsx";
import {MEDIA_SHARE_KINDS} from "../../service/MediaShareService.js";
import VideoReferences from "./VideoReferences.jsx";
import MediaPrompt from "./MediaPrompt.jsx";
import {downloadFileName, renameMedia} from "./mediaActions.js";
import {mediaLabel, MEDIA_KINDS, MEDIA_NOUNS} from "./mediaItems.js";
import "./MediaViewer.css";

const PREFETCH_DISTANCE = 3;

const KIND_ICONS = {
    [MEDIA_KINDS.IMAGE]: FiImage,
    [MEDIA_KINDS.VIDEO]: FiFilm,
    [MEDIA_KINDS.MODEL_3D]: FiBox
};

const kindTitle = (item) => {
    const noun = MEDIA_NOUNS[item.kind];
    return noun.charAt(0).toUpperCase() + noun.slice(1);
};

const formatBytes = (bytes) => {
    if (!Number.isFinite(bytes)) {
        return null;
    }

    if (bytes >= 1024 * 1024) {
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const formatDate = (iso, options) => {
    const parsed = iso ? new Date(iso) : null;
    return parsed && !Number.isNaN(parsed.getTime()) ? parsed.toLocaleString(undefined, options) : null;
};

const resolutionOf = (item) => {
    if (item.kind === MEDIA_KINDS.VIDEO) {
        return item.size || null;
    }

    return item.width && item.height ? `${item.width}×${item.height}` : null;
};

const present = (value) => value !== null && value !== undefined && value !== "";

const summaryParts = (item) => {
    const isVideo = item.kind === MEDIA_KINDS.VIDEO;

    return [
        kindTitle(item),
        isVideo && Number.isFinite(item.seconds) ? `${item.seconds} s` : null,
        resolutionOf(item),
        sizeText(item.dimensionsMm),
        formatDate(item.created, {dateStyle: "medium"})
    ].filter(present);
};

const detailRows = (item, admin) => {
    const isVideo = item.kind === MEDIA_KINDS.VIDEO;

    return [
        {label: "Created", value: formatDate(item.created, {dateStyle: "medium", timeStyle: "short"})},
        {label: "Length", value: isVideo && Number.isFinite(item.seconds) ? `${item.seconds} s` : null},
        {label: "Resolution", value: resolutionOf(item)},
        {label: "Size", value: sizeText(item.dimensionsMm)},
        {label: "Made as", value: item.kind === MEDIA_KINDS.MODEL_3D ? model3dMadeAs(item.modelKind, item.edited) : null},
        {label: "File size", value: formatBytes(item.fileSizeBytes)},
        {label: "Format", value: item.contentType},
        {label: "Model", value: item.model},
        {label: "Seed", value: item.seed ?? null},
        {label: "Steps", value: item.steps ?? null},
        {label: "Owner", value: admin ? (item.username || item.userId) : null}
    ].filter((row) => present(row.value));
};

function MediaViewer({items, index, admin, hasMore, loadingMore, onIndexChange, onLoadMore, onClose, onRenamed, onDeleted}) {
    const [renamingKey, setRenamingKey] = useState(null);
    const [renameValue, setRenameValue] = useState("");
    const [renameErrorState, setRenameErrorState] = useState({key: null, message: null});
    const [saving, setSaving] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const [showShareDialog, setShowShareDialog] = useState(false);
    const [infoOpen, setInfoOpen] = useState(true);
    const [downloadingFormat, setDownloadingFormat] = useState(null);
    const [downloadErrorKey, setDownloadErrorKey] = useState(null);
    const [zoomSlot, setZoomSlot] = useState(null);
    const viewerRef = useRef(null);
    const closeButtonRef = useRef(null);

    const item = items[index];
    const isVideo = item?.kind === MEDIA_KINDS.VIDEO;
    const isModel = item?.kind === MEDIA_KINDS.MODEL_3D;
    const modelCompleted = isModel && item.status === MODEL_3D_COMPLETED;
    const image = useGeneratedImageUrl(item && !isVideo && !isModel ? item.id : null, {admin});
    const video = useVideoObjectUrl(isVideo ? item.id : null, {admin, enabled: item?.status === VIDEO_COMPLETED});
    const poster = useVideoThumbnailUrl(isVideo ? item.id : null, {
        admin,
        enabled: Boolean(item?.thumbnailUrl)
    });
    const media = isVideo ? video : image;
    const canShare = Boolean(item) && !admin && !isModel && (!isVideo || item.status === VIDEO_COMPLETED);
    const isRenaming = Boolean(item) && renamingKey === item.key;
    const renameError = item && renameErrorState.key === item.key ? renameErrorState.message : null;
    const setRenameError = (message) => setRenameErrorState({key: item?.key ?? null, message});
    const setIsRenaming = (renaming) => setRenamingKey(renaming ? item?.key ?? null : null);
    const atEnd = index >= items.length - 1;
    const canGoNext = !atEnd || hasMore;
    const canGoPrevious = index > 0;

    useEffect(() => {
        const previouslyFocused = document.activeElement;
        const previousOverflow = document.body.style.overflow;

        document.body.style.overflow = "hidden";
        closeButtonRef.current?.focus();

        return () => {
            document.body.style.overflow = previousOverflow;
            previouslyFocused?.focus?.();
        };
    }, []);

    useEffect(() => {
        if (hasMore && !loadingMore && index >= items.length - PREFETCH_DISTANCE) {
            void onLoadMore();
        }
    }, [hasMore, loadingMore, index, items.length, onLoadMore]);

    if (!item) {
        return null;
    }

    const label = mediaLabel(item);
    const kindNoun = MEDIA_NOUNS[item.kind];
    const KindIcon = KIND_ICONS[item.kind];

    const goPrevious = () => {
        if (canGoPrevious) {
            onIndexChange(index - 1);
        }
    };

    const goNext = () => {
        if (!atEnd) {
            onIndexChange(index + 1);
        } else if (hasMore) {
            onLoadMore().then((added) => {
                if (added > 0) {
                    onIndexChange(index + 1);
                }
            });
        }
    };

    const startRenaming = () => {
        setRenameValue(item.name ?? "");
        setRenameError(null);
        setIsRenaming(true);
    };

    const submitRename = async (event) => {
        event.preventDefault();

        const trimmedName = renameValue.trim();

        if (!trimmedName) {
            setRenameError("Name can't be blank.");
            return;
        }

        setSaving(true);
        setRenameError(null);

        try {
            onRenamed(await renameMedia(item, trimmedName, admin));
            setIsRenaming(false);
        } catch (caughtError) {
            log.error('[MediaViewer] Rename failed', item.key, caughtError);
            setRenameError("Could not rename. Please try again.");
        } finally {
            setSaving(false);
        }
    };

    const downloadModelFile = async (format) => {
        setDownloadingFormat(format);
        setDownloadErrorKey(null);

        try {
            await downloadModel3d(item, format, admin);
        } catch (caughtError) {
            log.error('[MediaViewer] Download failed', item.key, format, caughtError);
            setDownloadErrorKey(item.key);
        } finally {
            setDownloadingFormat(null);
        }
    };

    const handleDeleted = (key) => {
        setShowDeleteDialog(false);
        onDeleted(key);
    };

    const handleKeyDown = (event) => {
        const typing = event.target instanceof HTMLElement && ["INPUT", "TEXTAREA"].includes(event.target.tagName);

        if (!typing && event.key === "ArrowLeft") {
            event.preventDefault();
            goPrevious();
            return;
        }

        if (!typing && event.key === "ArrowRight") {
            event.preventDefault();
            goNext();
            return;
        }

        if (typing && event.key === "Escape") {
            event.preventDefault();
            setIsRenaming(false);
            return;
        }

        handleDialogKeyDown(event, {containerElement: viewerRef.current, onDismiss: onClose});
    };

    const details = detailRows(item, admin);

    return createPortal(
        <div className="media-viewer-backdrop" role="presentation" onKeyDown={handleKeyDown}>
            <div
                ref={viewerRef}
                className={`media-viewer ${infoOpen ? "media-viewer--info-open" : ""}`}
                role="dialog"
                aria-modal="true"
                aria-label={`${kindTitle(item)} viewer`}
            >
                <header className="media-viewer-toolbar">
                    <span className="media-viewer-position">
                        {index + 1} of {items.length}{hasMore ? "+" : ""}
                    </span>

                    <div className="media-viewer-tools">
                        <button
                            type="button"
                            className={`media-viewer-tool media-viewer-info-toggle ${infoOpen ? "active" : ""}`}
                            onClick={() => setInfoOpen(!infoOpen)}
                            aria-label={infoOpen ? "Hide details" : "Show details"}
                            aria-pressed={infoOpen}
                            title={infoOpen ? "Hide details" : "Show details"}
                        >
                            <FiInfo/>
                        </button>
                        <button
                            type="button"
                            ref={closeButtonRef}
                            className="media-viewer-tool"
                            onClick={onClose}
                            aria-label="Close viewer"
                            title="Close"
                        >
                            <FiX/>
                        </button>
                    </div>
                </header>

                <div className="media-viewer-main">
                    <div className="media-viewer-stage-area">
                        <div className="media-viewer-stage" key={item.key}>
                            {media.objectUrl && (isVideo ? (
                                <video
                                    className="media-viewer-media"
                                    src={media.objectUrl}
                                    poster={poster.objectUrl ?? undefined}
                                    controls
                                    playsInline
                                    preload="metadata"
                                    aria-label={label}
                                />
                            ) : (
                                <img className="media-viewer-media" src={media.objectUrl} alt={label}/>
                            ))}
                            {isVideo && media.loading && poster.objectUrl && (
                                <img className="media-viewer-media media-viewer-poster" src={poster.objectUrl} alt=""/>
                            )}
                            {media.loading && (
                                <span className="media-viewer-spinner" role="status" aria-label={`Loading ${kindNoun}`}/>
                            )}
                            {media.error && (
                                <div className="media-viewer-message media-viewer-message--error">
                                    {`This ${kindNoun} is no longer available.`}
                                </div>
                            )}
                            {modelCompleted && (
                                <div className="generated-3d-model-frame">
                                    <Model3dPreview
                                        modelId={item.id}
                                        label={label}
                                        dimensionsMm={item.dimensionsMm}
                                        admin={admin}
                                        zoomSlot={zoomSlot}
                                    />
                                </div>
                            )}
                            {((isVideo && isVideoPending(item)) || (isModel && isModel3dPending(item))) && (
                                <div className="media-viewer-message">
                                    Still generating{item.progress > 0 && item.progress < 100 ? ` · ${item.progress}%` : ""}
                                </div>
                            )}
                            {isVideo && item.status === VIDEO_FAILED && (
                                <div className="media-viewer-message media-viewer-message--error">
                                    {videoErrorMessage(item.errorCode)}
                                </div>
                            )}
                            {isModel && item.status === MODEL_3D_FAILED && (
                                <div className="media-viewer-message media-viewer-message--error">
                                    {item.errorMessage || "The 3D model could not be generated."}
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            className="media-viewer-nav media-viewer-nav--previous"
                            onClick={goPrevious}
                            disabled={!canGoPrevious}
                            aria-label="Previous"
                        >
                            <FiChevronLeft/>
                        </button>
                        <button
                            type="button"
                            className="media-viewer-nav media-viewer-nav--next"
                            onClick={goNext}
                            disabled={!canGoNext}
                            aria-label="Next"
                        >
                            <FiChevronRight/>
                        </button>
                    </div>

                    <aside className="media-viewer-panel" aria-label="Details">
                        <div className="media-viewer-heading">
                            <span className="media-viewer-kind" aria-hidden="true">
                                <KindIcon/>
                            </span>

                            <div className="media-viewer-heading-text">
                                {isRenaming ? (
                                    <form className="media-viewer-rename-form" onSubmit={submitRename}>
                                        <input
                                            type="text"
                                            className="media-viewer-rename-input"
                                            value={renameValue}
                                            onChange={(event) => setRenameValue(event.target.value)}
                                            disabled={saving}
                                            autoFocus
                                            maxLength={200}
                                            aria-label="Name"
                                            placeholder={`Name this ${kindNoun}`}
                                        />
                                        <div className="media-viewer-rename-actions">
                                            <button type="submit" className="media-viewer-button media-viewer-button--primary"
                                                    disabled={saving} aria-label="Save name">
                                                <FiCheck/> Save
                                            </button>
                                            <button type="button" className="media-viewer-button" disabled={saving}
                                                    onClick={() => setIsRenaming(false)} aria-label="Cancel rename">
                                                Cancel
                                            </button>
                                        </div>
                                    </form>
                                ) : (
                                    <h3 className="media-viewer-title">{label}</h3>
                                )}
                                {renameError && <span className="media-viewer-rename-error" role="alert">{renameError}</span>}
                                <p className="media-viewer-summary">{summaryParts(item).join(" · ")}</p>
                                {modelCompleted && item.modelKind === MODEL_3D_PART && (
                                    <p className="media-viewer-summary">Check the measurements before printing.</p>
                                )}
                                {admin && item.userId && (
                                    <p className="media-viewer-owner">by {item.username || item.userId}</p>
                                )}
                            </div>
                        </div>

                        <div className="media-viewer-actions">
                            {modelCompleted && <div ref={setZoomSlot}/>}
                            {modelCompleted && item.formats.map((format) => (
                                <button
                                    key={format}
                                    type="button"
                                    className="media-viewer-button"
                                    onClick={() => downloadModelFile(format)}
                                    disabled={downloadingFormat !== null}
                                    aria-label={`Download ${format.toUpperCase()}`}
                                >
                                    <FiDownload/> {format.toUpperCase()}
                                </button>
                            ))}
                            {!isModel && (media.objectUrl ? (
                                <a
                                    className="media-viewer-button"
                                    href={media.objectUrl}
                                    download={downloadFileName(item)}
                                    aria-label="Download"
                                >
                                    <FiDownload/> Download
                                </a>
                            ) : (
                                <button type="button" className="media-viewer-button" disabled>
                                    <FiDownload/> Download
                                </button>
                            ))}
                            {!isRenaming && (
                                <button type="button" className="media-viewer-button" onClick={startRenaming}
                                        aria-label={`Rename ${label}`}>
                                    <FiEdit2/> Rename
                                </button>
                            )}
                            {canShare && (
                                <button type="button" className="media-viewer-button"
                                        onClick={() => setShowShareDialog(true)} aria-label={`Share ${label}`}>
                                    <FiShare2/> Share
                                </button>
                            )}
                            <button type="button" className="media-viewer-button media-viewer-button--danger"
                                    onClick={() => setShowDeleteDialog(true)} aria-label={`Delete ${label}`}>
                                <FiTrash2/> Delete
                            </button>
                        </div>

                        {downloadErrorKey === item.key && (
                            <span className="media-viewer-rename-error" role="alert">
                                The file could not be downloaded. Please try again.
                            </span>
                        )}

                        {isVideo && (
                            <VideoReferences
                                key={`references:${item.key}`}
                                admin={admin}
                                referenceImageId={item.referenceImageId}
                                referenceAttachmentId={item.referenceAttachmentId}
                            />
                        )}

                        <MediaPrompt key={`prompt:${item.key}`} prompt={item.prompt} revisedPrompt={item.revisedPrompt}/>

                        {details.length > 0 && (
                            <section className="media-viewer-section" aria-label="Information">
                                <h4 className="media-viewer-section-title">Information</h4>
                                <dl className="media-viewer-detail-grid">
                                    {details.map((row) => (
                                        <div className="media-viewer-detail" key={row.label}>
                                            <dt>{row.label}</dt>
                                            <dd>{row.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </section>
                        )}
                    </aside>
                </div>
            </div>

            {showShareDialog && canShare && (
                <ShareMediaDialog
                    key={item.key}
                    kind={isVideo ? MEDIA_SHARE_KINDS.VIDEO : MEDIA_SHARE_KINDS.IMAGE}
                    mediaId={item.id}
                    onClose={() => setShowShareDialog(false)}
                />
            )}

            {showDeleteDialog && (
                <DeleteMediaDialog
                    item={item}
                    admin={admin}
                    onCancel={() => setShowDeleteDialog(false)}
                    onDeleted={handleDeleted}
                />
            )}
        </div>,
        document.body
    );
}

MediaViewer.propTypes = {
    items: PropTypes.arrayOf(PropTypes.object).isRequired,
    index: PropTypes.number.isRequired,
    admin: PropTypes.bool,
    hasMore: PropTypes.bool,
    loadingMore: PropTypes.bool,
    onIndexChange: PropTypes.func.isRequired,
    onLoadMore: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
    onRenamed: PropTypes.func.isRequired,
    onDeleted: PropTypes.func.isRequired
};

export default MediaViewer;
