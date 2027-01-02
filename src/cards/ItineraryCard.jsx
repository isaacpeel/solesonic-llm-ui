import PropTypes from 'prop-types';
import {StatsCard} from '../stats/StatsParts.jsx';
import {Sources} from './CardParts.jsx';
import {fieldsOf, listOf, sourcesOf, textOf} from './cardContent.js';

function ItineraryCard({content}) {
    const before = listOf(content.before).map((item) => ({text: textOf(item.text), sources: sourcesOf(item)})).filter(({text}) => text);
    const days = listOf(content.days)
        .map(({title, items}) => ({title: textOf(title), items: listOf(items).map((item) => fieldsOf(item, ['time', 'text'])).filter(({text}) => text)}))
        .filter(({items}) => items.length > 0);

    if (days.length === 0) {
        return null;
    }

    return (
        <StatsCard title={textOf(content.title) || 'Itinerary'} season="" testId="itinerary-card">
            {before.length > 0 && (
                <div className="card-section">
                    <h4>Before you go</h4>
                    <ul className="card-bullets">
                        {before.map(({text, sources}) => <li key={text}>{text}<Sources sources={sources}/></li>)}
                    </ul>
                </div>
            )}
            {days.map(({title, items}, index) => (
                <div className="card-section" key={index}>
                    <h4>{title || `Day ${index + 1}`}</h4>
                    <ul className="itinerary-items">
                        {items.map(({time, text}, item) => <li key={item}><span className="stats-muted">{time}</span><span>{text}</span></li>)}
                    </ul>
                </div>
            ))}
            <div className="card-section"><Sources sources={sourcesOf(content)}/></div>
        </StatsCard>
    );
}

ItineraryCard.propTypes = {content: PropTypes.object.isRequired};

export default ItineraryCard;
