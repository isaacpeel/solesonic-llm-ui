import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink} from './CardParts.jsx';
import {fieldsOf, formatCount, formatMoment, listOf, numberOf, textOf, urlOf} from './cardContent.js';

function changeOf({count, previous, isNew}) {
    if (isNew) {
        return 'New';
    }

    if (count === previous) {
        return 'Same as before';
    }

    return `${count > previous ? 'Up' : 'Down'} from ${formatCount(previous)}`;
}

function LogErrorsCard({content}) {
    const errors = listOf(content.errors)
        .map((error) => ({
            ...fieldsOf(error, ['service', 'type', 'message', 'lastSeen']),
            count: numberOf(error.count) ?? 0, previous: numberOf(error.previous) ?? 0, isNew: error.isNew === true, url: urlOf(error.url),
        }))
        .filter(({message, type}) => message || type);

    const since = textOf(content.since);
    const period = formatMoment(since) ? `Since ${formatMoment(since)}` : since && `Last ${since}`;

    if (errors.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Errors'} season={period} testId="log-errors-card">
            <ul className="card-list">
                {errors.map((error, index) => (
                    <li key={index}>
                        <div className="card-heading">
                            <span className="card-name">{error.service}</span>
                            {error.type && <span className="stats-muted">{error.type}</span>}
                            <span className="card-aside">{formatCount(error.count)}</span>
                        </div>
                        {error.message && <p className="log-message">{error.message}</p>}
                        <div className="card-meta">
                            <span data-new={error.isNew || undefined}>{changeOf(error)}</span>
                            {formatMoment(error.lastSeen) && <span>{`Last ${formatMoment(error.lastSeen)}`}</span>}
                            {error.url && <ExternalLink url={error.url}>Open in HyperDX</ExternalLink>}
                        </div>
                    </li>
                ))}
            </ul>
            {content.truncated === true && <footer className="stats-card-footer">There are more. These are the most frequent.</footer>}
        </StatsCard>
    );
}

LogErrorsCard.propTypes = {content: PropTypes.object.isRequired};

export default LogErrorsCard;
