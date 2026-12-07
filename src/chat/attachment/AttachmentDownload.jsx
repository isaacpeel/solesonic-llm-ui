import PropTypes from 'prop-types';
import {ArrowDownTrayIcon} from '@heroicons/react/20/solid';
import './AttachmentDownload.css';

const DEFAULT_FILE_NAME = 'attachment';

function AttachmentDownload({url, fileName, children}) {
    if (!url) {
        return children ?? null;
    }

    const name = fileName || DEFAULT_FILE_NAME;
    const className = children ? 'attachment-download attachment-download--fill' : 'attachment-download';

    return (
        <a
            className={className}
            href={url}
            download={name}
            aria-label={`Download ${fileName || 'file'}`}
            title={`Download ${name}`}
        >
            {children}
            <span className="attachment-download-badge" aria-hidden="true">
                <ArrowDownTrayIcon/>
            </span>
        </a>
    );
}

AttachmentDownload.propTypes = {
    url: PropTypes.string,
    fileName: PropTypes.string,
    children: PropTypes.node,
};

export default AttachmentDownload;
