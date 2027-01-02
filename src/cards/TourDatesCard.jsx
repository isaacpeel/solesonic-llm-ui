import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {Sources} from './CardParts.jsx';
import {fieldsOf, formatDay, listOf, plural, sourcesOf, textOf} from './cardContent.js';

function TourDatesCard({content}) {
    const dates = listOf(content.dates)
        .map((show) => ({...fieldsOf(show, ['date', 'city', 'venue', 'note']), sources: sourcesOf(show)}))
        .filter(({date, city}) => formatDay(date) && city);

    if (dates.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Tour dates'} season={plural(dates.length, 'date')} testId="tour-dates-card">
            <ul className="card-list">
                {dates.map(({date, city, venue, note, sources}) => (
                    <li key={`${date}-${city}-${venue}`}>
                        <div className="card-heading">
                            <span className="card-name">{city}</span>
                            <time className="card-aside" dateTime={date}>{formatDay(date)}</time>
                        </div>
                        {venue && <div>{venue}</div>}
                        {note && <div className="stats-muted">{note}</div>}
                        <Sources sources={sources}/>
                    </li>
                ))}
            </ul>
            <footer className="stats-card-footer">Dates can change. Check the official seller before you buy.</footer>
        </StatsCard>
    );
}

TourDatesCard.propTypes = {content: PropTypes.object.isRequired};

export default TourDatesCard;
