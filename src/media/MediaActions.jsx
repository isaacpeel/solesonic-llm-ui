import PropTypes from 'prop-types';
import {useFeatureFlags} from '../context/useFeatureFlags.jsx';
import MessageCopyButton from '../chat/message/MessageCopyButton.jsx';
import './MediaActions.css';

export function MediaActions({children}) {
    return <div className="media-actions">{children}</div>;
}

MediaActions.propTypes = {
    children: PropTypes.node,
};

export function MediaAction({icon: Icon, label, href, download, onClick, disabled = false, children, ...rest}) {
    const content = (
        <>
            {Icon && <Icon aria-hidden="true"/>}
            {label}
            {children}
        </>
    );

    if (href) {
        return <a className="media-action" href={href} download={download} {...rest}>{content}</a>;
    }

    return (
        <button type="button" className="media-action" onClick={onClick} disabled={disabled} {...rest}>
            {content}
        </button>
    );
}

MediaAction.propTypes = {
    icon: PropTypes.elementType,
    label: PropTypes.string.isRequired,
    href: PropTypes.string,
    download: PropTypes.string,
    onClick: PropTypes.func,
    disabled: PropTypes.bool,
    children: PropTypes.node,
};

export function MediaDetailsToggle({open, onToggle, controls}) {
    const {mediaDetails} = useFeatureFlags();

    if (!mediaDetails) {
        return null;
    }

    return (
        <MediaAction label="Details" onClick={onToggle} aria-expanded={open} aria-controls={controls}>
            <span className={`media-action-chevron${open ? ' media-action-chevron--expanded' : ''}`} aria-hidden="true">
                ▾
            </span>
        </MediaAction>
    );
}

MediaDetailsToggle.propTypes = {
    open: PropTypes.bool.isRequired,
    onToggle: PropTypes.func.isRequired,
    controls: PropTypes.string.isRequired,
};

export function MediaDetails({id, rows}) {
    const {mediaDetails} = useFeatureFlags();

    if (!mediaDetails) {
        return null;
    }

    return (
        <dl className="media-details" id={id}>
            {rows.map((row) => (
                <div className="media-details-row" key={row.label}>
                    <dt>
                        {row.label}
                        {row.copyText && <MessageCopyButton text={row.copyText}/>}
                    </dt>
                    {row.value !== undefined && (
                        <dd className={row.prose ? 'media-details-prose' : undefined}>{row.value}</dd>
                    )}
                </div>
            ))}
        </dl>
    );
}

MediaDetails.propTypes = {
    id: PropTypes.string.isRequired,
    rows: PropTypes.arrayOf(PropTypes.shape({
        label: PropTypes.string.isRequired,
        value: PropTypes.node,
        copyText: PropTypes.string,
        prose: PropTypes.bool,
    })).isRequired,
};
