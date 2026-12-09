import {useEffect, useId, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import PropTypes from 'prop-types';
import log from 'loglevel';
import {XMarkIcon} from '@heroicons/react/20/solid';

import UserMultiSelect from '../common/UserMultiSelect.jsx';
import {CHAT_HISTORY_PORTAL_ATTRIBUTE} from '../chat/message/ChatRowMenu.jsx';
import {handleDialogKeyDown} from '../util/dialogFocus.js';
import mediaShareService, {describeShareError, MEDIA_SHARE_KINDS, shareLink} from '../service/MediaShareService.js';
import CopyLinkButton from './CopyLinkButton.jsx';
import './ShareMediaDialog.css';

function ShareMediaDialog({kind, mediaId, onClose}) {
    const titleId = useId();
    const noun = kind === MEDIA_SHARE_KINDS.VIDEO ? 'video' : 'image';

    const [people, setPeople] = useState([]);
    const [submitting, setSubmitting] = useState(false);
    const [shareError, setShareError] = useState(null);
    const [links, setLinks] = useState([]);

    const dialogRef = useRef(null);

    useEffect(() => {
        const previouslyFocused = document.activeElement;

        dialogRef.current?.querySelector('input')?.focus();

        return () => {
            previouslyFocused?.focus?.();
        };
    }, []);

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (submitting || people.length === 0) {
            return;
        }

        setSubmitting(true);
        setShareError(null);

        const results = await Promise.allSettled(
            people.map((person) => mediaShareService.share({kind, mediaId, username: person.username})));

        const created = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
        const failed = people.filter((_, index) => results[index].status === 'rejected');

        if (failed.length > 0) {
            const firstFailure = results.find((result) => result.status === 'rejected').reason;
            log.warn('[ShareMediaDialog] Could not share', firstFailure);
            setShareError(`${failed.map((person) => person.username).join(', ')}: ${describeShareError(firstFailure)}`);
        }

        setLinks((current) => [...created, ...current.filter((link) => !created.some((share) => share.shareId === link.shareId))]);
        setPeople(failed);
        setSubmitting(false);
    };

    const handleKeyDown = (event) => {
        event.stopPropagation();
        handleDialogKeyDown(event, {containerElement: dialogRef.current, onDismiss: onClose});
    };

    return createPortal(
        <div
            className="share-media-backdrop"
            role="presentation"
            onKeyDown={handleKeyDown}
            {...{[CHAT_HISTORY_PORTAL_ATTRIBUTE]: 'true'}}
        >
            <form
                ref={dialogRef}
                className="share-media-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                onSubmit={handleSubmit}
            >
                <div className="share-media-header">
                    <h3 className="share-media-title" id={titleId}>Share this {noun}</h3>
                    <button type="button" className="share-media-close" onClick={onClose} aria-label="Close">
                        <XMarkIcon aria-hidden="true"/>
                    </button>
                </div>

                <div className="share-media-field-row">
                    <div className="share-media-field">
                        <UserMultiSelect value={people} onChange={setPeople} disabled={submitting} ariaLabel="Share with"/>
                    </div>
                    <button type="submit" className="share-media-confirm" disabled={submitting || people.length === 0}>
                        {submitting ? 'Creating…' : 'Create links'}
                    </button>
                </div>

                {shareError && <p className="share-media-error" role="alert">{shareError}</p>}

                {links.length > 0 && (
                    <div className="share-media-links">
                        {links.map((link) => (
                            <div key={link.shareId} className="share-media-link-row">
                                <span className="share-media-recipient">{link.recipientUsername}</span>
                                <input
                                    className="share-media-link"
                                    type="text"
                                    readOnly
                                    aria-label={`Link for ${link.recipientUsername}`}
                                    value={shareLink(link.shareId)}
                                    onFocus={(event) => event.target.select()}
                                />
                                <CopyLinkButton link={shareLink(link.shareId)}/>
                            </div>
                        ))}
                    </div>
                )}
            </form>
        </div>,
        document.body,
    );
}

ShareMediaDialog.propTypes = {
    kind: PropTypes.oneOf(Object.values(MEDIA_SHARE_KINDS)).isRequired,
    mediaId: PropTypes.string.isRequired,
    onClose: PropTypes.func.isRequired,
};

export default ShareMediaDialog;
