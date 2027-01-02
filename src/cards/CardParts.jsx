import PropTypes from 'prop-types';
import './Cards.css';

export function ExternalLink({url, children, className}) {
    return url
        ? <a className={className} href={url} target="_blank" rel="noopener noreferrer">{children}</a>
        : <span className={className}>{children}</span>;
}

export function Sources({sources}) {
    if (sources.length === 0) {
        return null;
    }

    return (
        <div className="card-sources">
            <span>{sources.length === 1 ? 'Source: ' : 'Sources: '}</span>
            {sources.map(({name, url}, index) => (
                <span key={url}>
                    {index > 0 && ', '}
                    <ExternalLink url={url}>{name}</ExternalLink>
                </span>
            ))}
        </div>
    );
}

export function InlineCode({text}) {
    return text.split(/(`[^`]+`)/).map((part, index) => (
        part.length > 2 && part.startsWith('`') && part.endsWith('`') ? <code key={index}>{part.slice(1, -1)}</code> : part
    ));
}

export function Notes({notes}) {
    return notes.length > 0 && <div className="stats-card-footer">{notes.map((note) => <div key={note}>{note}</div>)}</div>;
}

const sourcesShape = PropTypes.arrayOf(PropTypes.shape({name: PropTypes.string.isRequired, url: PropTypes.string.isRequired}));

ExternalLink.propTypes = {url: PropTypes.string.isRequired, children: PropTypes.node.isRequired, className: PropTypes.string};

Sources.propTypes = {sources: sourcesShape.isRequired};

InlineCode.propTypes = {text: PropTypes.string.isRequired};

Notes.propTypes = {notes: PropTypes.arrayOf(PropTypes.string).isRequired};
