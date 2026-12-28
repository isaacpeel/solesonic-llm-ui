import {ArrowTopRightOnSquareIcon} from '@heroicons/react/20/solid';
import './MessageTraceLink.css';

function MessageTraceLink({url}) {
    return (
        <a
            className="message-trace-link"
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open trace in HyperDX"
            title="Open trace in HyperDX"
        >
            <ArrowTopRightOnSquareIcon/>
        </a>
    );
}

export default MessageTraceLink;
