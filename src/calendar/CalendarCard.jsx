import {useId, useState} from 'react';
import PropTypes from 'prop-types';
import {CalendarDaysIcon, MapPinIcon, UsersIcon} from '@heroicons/react/24/outline';
import {agendaDays, formatLongDay, rangeTitle, spanLabel} from './calendarAgenda.js';
import './CalendarCard.css';

const COLLAPSED_EVENTS = 8;
const NAMED_GUESTS = 3;

function firstEvents(days, limit) {
    let left = limit;

    return days
        .map((group) => {
            const rows = group.rows.slice(0, Math.max(left, 0));
            left -= rows.length;

            return {...group, rows};
        })
        .filter(({rows}) => rows.length > 0);
}

const guestText = (guests) => (guests.length > NAMED_GUESTS
    ? `${guests.slice(0, NAMED_GUESTS).join(', ')} +${guests.length - NAMED_GUESTS}`
    : guests.join(', '));

function CalendarEvent({row}) {
    const span = spanLabel(row);

    return (
        <li className="calendar-event" data-state={row.isNow ? 'now' : row.isOver ? 'over' : undefined}>
            <div className="calendar-event-time">
                <span>{row.allDay ? 'All day' : row.startTime}</span>
                {row.endTime && <span className="calendar-event-end"><span className="calendar-sr-only">to </span>{row.endTime}</span>}
            </div>
            <div className="calendar-event-body">
                <div className="calendar-event-heading">
                    {row.link
                        ? <a className="calendar-event-title" href={row.link} target="_blank" rel="noopener noreferrer">{row.title}</a>
                        : <span className="calendar-event-title">{row.title}</span>}
                    {row.isNow && <span className="calendar-pill calendar-pill-now">Now</span>}
                </div>
                {span && <div className="calendar-event-detail">{span}</div>}
                {row.location && (
                    <div className="calendar-event-detail">
                        <MapPinIcon aria-hidden="true"/>
                        <span><span className="calendar-sr-only">Location: </span>{row.location}</span>
                    </div>
                )}
                {row.guests.length > 0 && (
                    <div className="calendar-event-detail" title={row.guests.join(', ')}>
                        <UsersIcon aria-hidden="true"/>
                        <span><span className="calendar-sr-only">Guests: </span>{guestText(row.guests)}</span>
                    </div>
                )}
            </div>
        </li>
    );
}

function CalendarCard({content}) {
    const titleId = useId();
    const [expanded, setExpanded] = useState(false);
    const days = agendaDays(content);
    const total = days.reduce((count, {rows}) => count + rows.length, 0);

    if (total === 0) {
        return null;
    }

    const isOneDay = content.from === content.to;
    const isCollapsible = total > COLLAPSED_EVENTS + 1;
    const shownDays = isCollapsible && !expanded ? firstEvents(days, COLLAPSED_EVENTS) : days;

    return (
        <section className="calendar-card" aria-labelledby={titleId} data-testid="calendar-card">
            <header className="calendar-card-header">
                <CalendarDaysIcon className="calendar-card-icon" aria-hidden="true"/>
                <h3 id={titleId}>{rangeTitle(content)}</h3>
                {isOneDay && days[0].isToday && <span className="calendar-pill">Today</span>}
                <span className="calendar-card-count">{`${total}${content.cutShort ? '+' : ''} ${total === 1 ? 'event' : 'events'}`}</span>
            </header>

            {shownDays.map(({day, isToday, rows}) => (
                <div className="calendar-day" key={day}>
                    {!isOneDay && (
                        <h4 className="calendar-day-title">
                            {formatLongDay(day)}
                            {isToday && <span className="calendar-pill">Today</span>}
                        </h4>
                    )}
                    <ul className="calendar-events">
                        {rows.map((row) => <CalendarEvent key={row.id} row={row}/>)}
                    </ul>
                </div>
            ))}

            {isCollapsible && (
                <button type="button" className="calendar-card-more" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                    {expanded ? 'Show fewer' : `Show all ${total} events`}
                </button>
            )}
        </section>
    );
}

CalendarEvent.propTypes = {
    row: PropTypes.shape({
        title: PropTypes.string,
        allDay: PropTypes.bool.isRequired,
        startTime: PropTypes.string,
        endTime: PropTypes.string,
        location: PropTypes.string,
        guests: PropTypes.arrayOf(PropTypes.string).isRequired,
        link: PropTypes.string,
        isNow: PropTypes.bool.isRequired,
        isOver: PropTypes.bool.isRequired,
    }).isRequired,
};

CalendarCard.propTypes = {
    content: PropTypes.shape({
        from: PropTypes.string,
        to: PropTypes.string,
        cutShort: PropTypes.bool,
        events: PropTypes.array,
    }).isRequired,
};

export default CalendarCard;
