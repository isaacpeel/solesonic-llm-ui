import {
    ArrowPathIcon,
    DocumentIcon,
    ExclamationTriangleIcon,
    InformationCircleIcon,
    XMarkIcon,
} from '@heroicons/react/20/solid';
import {isImageAttachment} from '../../util/imageValidation.js';
import AttachmentDownload from './AttachmentDownload.jsx';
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

    const canDownload = !!downloadUrl && status !== UPLOADING && status !== FAILED;
    const downloadHref = canDownload ? downloadUrl : undefined;

    if (!isImage) {
        return (
            <div className="attachment-thumbnail attachment-thumbnail-file" title={fileName}>
                <AttachmentDownload url={downloadHref} fileName={fileName}>
                    <DocumentIcon className="attachment-thumbnail-file-icon"/>
                </AttachmentDownload>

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

            <AttachmentDownload url={downloadHref} fileName={fileName}/>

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
