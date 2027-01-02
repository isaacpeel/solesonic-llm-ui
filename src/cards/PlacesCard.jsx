import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {Sources} from './CardParts.jsx';
import {fieldsOf, listOf, sourcesOf, textOf} from './cardContent.js';

function PlacesCard({content}) {
    const places = listOf(content.places)
        .map((place) => ({...fieldsOf(place, ['name', 'area', 'price', 'knownFor', 'note']), sources: sourcesOf(place)}))
        .filter(({name}) => name);

    if (places.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Places'} season="" testId="places-card">
            <ul className="card-list">
                {places.map(({name, area, price, knownFor, note, sources}) => (
                    <li key={name}>
                        <div className="card-heading">
                            <span className="card-name">{name}</span>
                            {price && <span className="card-aside">{price}</span>}
                        </div>
                        {area && <div className="stats-muted">{area}</div>}
                        {knownFor && <p>{knownFor}</p>}
                        {note && <p className="stats-muted">{note}</p>}
                        <Sources sources={sources}/>
                    </li>
                ))}
            </ul>
            <footer className="stats-card-footer">Check hours and whether a place is still open before you go.</footer>
        </StatsCard>
    );
}

PlacesCard.propTypes = {content: PropTypes.object.isRequired};

export default PlacesCard;
