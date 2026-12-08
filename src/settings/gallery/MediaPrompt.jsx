import {useEffect, useLayoutEffect, useRef, useState} from "react";
import PropTypes from "prop-types";
import {FiCheck, FiCopy} from "react-icons/fi";
import log from "loglevel";

const COPIED_RESET_MS = 2000;

function MediaPrompt({prompt, revisedPrompt}) {
    const hasRevision = Boolean(revisedPrompt) && revisedPrompt !== prompt;
    const [showRevised, setShowRevised] = useState(false);
    const [expanded, setExpanded] = useState(false);
    const [overflowing, setOverflowing] = useState(false);
    const [copied, setCopied] = useState(false);
    const textRef = useRef(null);

    const text = showRevised && hasRevision ? revisedPrompt : prompt;

    useLayoutEffect(() => {
        const element = textRef.current;

        if (!element) {
            return;
        }

        setOverflowing(element.scrollHeight > element.clientHeight + 1);
    }, [text, expanded]);

    useEffect(() => {
        if (!copied) {
            return undefined;
        }

        const timeout = setTimeout(() => setCopied(false), COPIED_RESET_MS);

        return () => clearTimeout(timeout);
    }, [copied]);

    if (!prompt && !hasRevision) {
        return null;
    }

    const selectVersion = (revised) => {
        setShowRevised(revised);
        setExpanded(false);
    };

    const copyPrompt = async () => {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
        } catch (caughtError) {
            log.warn('[MediaPrompt] Copy failed', caughtError);
        }
    };

    return (
        <section className="media-viewer-section media-viewer-prompt-card" aria-label="Prompt">
            <div className="media-viewer-prompt-header">
                {hasRevision ? (
                    <div className="media-viewer-prompt-tabs" role="tablist" aria-label="Prompt version">
                        <button
                            type="button"
                            role="tab"
                            aria-selected={!showRevised}
                            className={`media-viewer-prompt-tab ${!showRevised ? "active" : ""}`}
                            onClick={() => selectVersion(false)}
                        >
                            Your prompt
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={showRevised}
                            className={`media-viewer-prompt-tab ${showRevised ? "active" : ""}`}
                            onClick={() => selectVersion(true)}
                        >
                            Rewritten
                        </button>
                    </div>
                ) : (
                    <h4 className="media-viewer-section-title">Prompt</h4>
                )}

                <button
                    type="button"
                    className="media-viewer-prompt-copy"
                    onClick={copyPrompt}
                    aria-label={copied ? "Prompt copied" : "Copy prompt"}
                    title="Copy prompt"
                >
                    {copied ? <FiCheck/> : <FiCopy/>}
                    <span>{copied ? "Copied" : "Copy"}</span>
                </button>
            </div>

            <p ref={textRef} className={`media-viewer-prompt-text ${expanded ? "expanded" : ""}`}>{text}</p>

            {(overflowing || expanded) && (
                <button type="button" className="media-viewer-prompt-more" onClick={() => setExpanded(!expanded)}>
                    {expanded ? "Show less" : "Show more"}
                </button>
            )}
        </section>
    );
}

MediaPrompt.propTypes = {
    prompt: PropTypes.string,
    revisedPrompt: PropTypes.string
};

export default MediaPrompt;
