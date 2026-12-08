import {useEffect, useRef, useState} from 'react';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {CheckIcon, ClipboardDocumentIcon} from '@heroicons/react/20/solid';

const COPIED_FEEDBACK_MILLISECONDS = 1600;

function CopyLinkButton({link}) {
    const [copied, setCopied] = useState(false);
    const [failed, setFailed] = useState(false);
    const resetTimeoutRef = useRef(null);

    useEffect(() => () => clearTimeout(resetTimeoutRef.current), []);

    const copy = async () => {
        clearTimeout(resetTimeoutRef.current);

        try {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setFailed(false);
        } catch (caughtError) {
            log.warn('[CopyLinkButton] Could not copy the link', caughtError);
            setCopied(false);
            setFailed(true);
        }

        resetTimeoutRef.current = setTimeout(() => {
            setCopied(false);
            setFailed(false);
        }, COPIED_FEEDBACK_MILLISECONDS);
    };

    return (
        <button type="button" className="share-media-copy" onClick={copy} aria-label={copied ? 'Link copied' : 'Copy link'}>
            {copied ? <CheckIcon aria-hidden="true"/> : <ClipboardDocumentIcon aria-hidden="true"/>}
            {copied ? 'Copied' : failed ? 'Copy failed' : 'Copy'}
        </button>
    );
}

CopyLinkButton.propTypes = {
    link: PropTypes.string.isRequired,
};

export default CopyLinkButton;
