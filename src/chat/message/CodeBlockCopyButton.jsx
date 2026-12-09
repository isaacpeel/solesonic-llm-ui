import {useCallback, useEffect, useRef, useState} from 'react';
import log from 'loglevel';
import {CheckIcon, ClipboardDocumentIcon} from '@heroicons/react/20/solid';
import './CodeBlockCopyButton.css';

const COPIED_FEEDBACK_MILLISECONDS = 1600;

/*
 * Copies the block's raw text, trailing newline trimmed — users pasting into a terminal
 * generally don't want the block's trailing blank line. Same interaction as the
 * message-level copy button, just scoped to a single code block.
 */
function CodeBlockCopyButton({text}) {
    const [hasCopied, setHasCopied] = useState(false);
    const resetTimeoutRef = useRef(null);

    useEffect(() => {
        return () => {
            if (resetTimeoutRef.current) {
                clearTimeout(resetTimeoutRef.current);
            }
        };
    }, []);

    const copyCode = useCallback(async () => {
        /* Undefined outside a secure context — an http:// deployment on anything but localhost. */
        if (!navigator.clipboard?.writeText) {
            log.error('Clipboard API unavailable; code block not copied.');
            return;
        }

        try {
            await navigator.clipboard.writeText(text.replace(/\n+$/, ''));
        } catch (caughtError) {
            log.error('Failed to copy code block to clipboard.', caughtError);
            return;
        }

        setHasCopied(true);

        if (resetTimeoutRef.current) {
            clearTimeout(resetTimeoutRef.current);
        }

        resetTimeoutRef.current = setTimeout(() => setHasCopied(false), COPIED_FEEDBACK_MILLISECONDS);
    }, [text]);

    return (
        <button
            type="button"
            className={`code-block-copy-button${hasCopied ? ' code-block-copy-button--copied' : ''}`}
            onClick={copyCode}
            aria-label={hasCopied ? 'Code copied' : 'Copy code to clipboard'}
            title={hasCopied ? 'Copied' : 'Copy code'}
        >
            {hasCopied ? <CheckIcon/> : <ClipboardDocumentIcon/>}
        </button>
    );
}

export default CodeBlockCopyButton;