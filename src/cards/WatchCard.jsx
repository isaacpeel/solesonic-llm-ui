import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {ExternalLink, Sources} from './CardParts.jsx';
import {fieldsOf, listOf, numberOf, sourcesOf, textOf, textsOf, urlOf} from './cardContent.js';

const AVAILABLE = 'available';
const PAID = 'paid';
const NONE = 'none';
const KINDS = {tv: 'Series', movie: 'Film'};

const titleOf = (title) => ({
    ...fieldsOf(title, ['name', 'kind', 'why', 'status']),
    year: numberOf(title.year),
    included: textsOf(title.included),
    free: textsOf(title.free),
    paid: textsOf(title.paid),
    url: urlOf(title.url),
    sources: sourcesOf(title),
});

function Services({label, names}) {
    return names.length > 0 && (
        <div className="watch-services">
            <span className="stats-muted">{label}</span>
            {names.map((name) => <span className="card-chip" key={name}>{name}</span>)}
        </div>
    );
}

function Availability({title, country}) {
    if (title.status !== AVAILABLE && title.status !== PAID) {
        return (
            <div className="stats-muted">
                {title.status === NONE ? `Not streaming in the ${country}` : "Couldn't check where it streams right now"}
            </div>
        );
    }

    return (
        <>
            <Services label="Included with" names={title.included}/>
            <Services label="Free on" names={title.free}/>
            <Services label="Rent or buy" names={title.paid}/>
        </>
    );
}

function WatchCard({content}) {
    const titles = listOf(content.titles).map(titleOf).filter(({name}) => name);
    const country = textOf(content.country) || 'US';

    if (titles.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Where to watch'} season={country} testId="watch-card">
            <ul className="card-list">
                {titles.map((title) => (
                    <li key={`${title.name}-${title.year}`}>
                        <div className="card-heading">
                            <ExternalLink className="card-name" url={title.url}>{title.name}</ExternalLink>
                            <span className="stats-muted">{[KINDS[title.kind], title.year].filter(Boolean).join(' · ')}</span>
                        </div>
                        {title.why && <p>{title.why}</p>}
                        <Availability title={title} country={country}/>
                        <Sources sources={title.sources}/>
                    </li>
                ))}
            </ul>
        </StatsCard>
    );
}

Services.propTypes = {label: PropTypes.string.isRequired, names: PropTypes.arrayOf(PropTypes.string).isRequired};

Availability.propTypes = {title: PropTypes.object.isRequired, country: PropTypes.string.isRequired};

WatchCard.propTypes = {content: PropTypes.object.isRequired};

export default WatchCard;
