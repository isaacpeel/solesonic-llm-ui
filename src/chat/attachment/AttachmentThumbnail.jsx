import {
    ArrowDownTrayIcon,
    ArrowPathIcon,
    DocumentIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
    XMarkIcon,
} from '@heroicons/react/20/solid';
import {isImageAttachment} from '../../util/imageValidation.js';
import './AttachmentThumbnail.css';

const UPLOADING = 'uploading';
const FAILED = 'failed';
const INFO = 'info';

function AttachmentNotice({notice, status}) {
    if (!notice?.text || status === FAILED) {
        return null;
    }

    const isInfo = notice.tone === INFO;
    const NoticeIcon = isInfo ? InformationCircleIcon : ExclamationTriangleIcon;
    const modifierClass = isInfo ? 'attachment-thumbnail-notice--info' : 'attachment-thumbnail-notice--warning';

    return (
        <span className={`attachment-thumbnail-notice ${modifierClass}`} role="img" title={notice.text} aria-label={notice.text}>
            <NoticeIcon/>
        </span>
    );
}

function AttachmentThumbnail({
    objectUrl,
    fileName,
    contentType,
    description,
    status,
    notice,
    unavailable = false,
    onRemove,
    onRetry,
    onExpand,
    downloadUrl,
}) {
    const isImage = isImageAttachment({contentType, fileName});
    const altText = description || fileName || (isImage ? 'Attached image' : 'Attached file');

    if (unavailable) {
        return (
            <div className="attachment-thumbnail attachment-thumbnail--unavailable" title={fileName}>
                <span className="attachment-thumbnail-unavailable-text">
                    {isImage ? 'Image no longer available' : 'File no longer available'}
                </span>
            </div>
        );
    }

    /*
     * Non-image attachments have nothing to preview and cannot be opened in the lightbox. Given a
     * downloadUrl (a sent message, whose bytes are already resolved), the tile saves the file instead.
     */
    if (!isImage) {
        const canDownload = !!downloadUrl && status !== UPLOADING && status !== FAILED;

        return (
            <div className="attachment-thumbnail attachment-thumbnail-file" title={fileName}>
                {canDownload ? (
                    <a
                        className="attachment-thumbnail-download"
                        href={downloadUrl}
                        download={fileName || 'attachment'}
                        aria-label={`Download ${fileName || 'file'}`}
                    >
                        <DocumentIcon className="attachment-thumbnail-file-icon"/>
                        <span className="attachment-thumbnail-download-badge" aria-hidden="true">
                            <ArrowDownTrayIcon/>
                        </span>
                    </a>
                ) : (
                    <DocumentIcon className="attachment-thumbnail-file-icon"/>
                )}

                {status === UPLOADING && (
                    <div className="attachment-thumbnail-overlay" role="status" aria-label={`Uploading ${fileName || 'file'}`}>
                        <span className="attachment-thumbnail-spinner"/>
                    </div>
                )}

                {status === FAILED && (
                    <button
                        type="button"
                        className="attachment-thumbnail-overlay attachment-thumbnail-retry"
                        onClick={onRetry}
                        aria-label={`Retry uploading ${fileName || 'file'}`}
                    >
                        <ArrowPathIcon/>
                    </button>
                )}

                <AttachmentNotice notice={notice} status={status}/>

                {onRemove && (
                    <button
                        type="button"
                        className="attachment-thumbnail-remove"
                        onClick={onRemove}
                        aria-label={`Remove ${fileName || 'file'}`}
                    >
                        <XMarkIcon/>
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="attachment-thumbnail">
            {onExpand ? (
                <button
                    type="button"
                    className="attachment-thumbnail-expand"
                    onClick={onExpand}
                    aria-label={`Expand ${fileName || 'image'}`}
                >
                    <img className="attachment-thumbnail-image" src={objectUrl} alt={altText}/>
                </button>
            ) : (
                <img className="attachment-thumbnail-image" src={objectUrl} alt={altText}/>
            )}

            {status === UPLOADING && (
                <div className="attachment-thumbnail-overlay" role="status" aria-label={`Uploading ${fileName || 'image'}`}>
                    <span className="attachment-thumbnail-spinner"/>
                </div>
            )}

            {status === FAILED && (
                <button
                    type="button"
                    className="attachment-thumbnail-overlay attachment-thumbnail-retry"
                    onClick={onRetry}
                    aria-label={`Retry uploading ${fileName || 'image'}`}
                >
                    <ArrowPathIcon/>
                </button>
            )}

            <AttachmentNotice notice={notice} status={status}/>

            {onRemove && (
                <button
                    type="button"
                    className="attachment-thumbnail-remove"
                    onClick={onRemove}
                    aria-label={`Remove ${fileName || 'image'}`}
                >
                    <XMarkIcon/>
                </button>
            )}
        </div>
    );
}

export default AttachmentThumbnail;
