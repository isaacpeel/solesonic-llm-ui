const LOCAL_TIME_PATTERN = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EVENT_LINK_PATTERN = /^https:\/\/(?:www|calendar)\.google\.com\//;
const DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

const LONG_DAY = {weekday: 'long', month: 'long', day: 'numeric'};
const SHORT_DAY = {weekday: 'short', month: 'short', day: 'numeric'};

const dayOf = (value) => (typeof value === 'string' ? value.slice(0, 10) : '');

const dayAsDate = (day) => new Date(`${day}T00:00:00Z`);

/* The API writes times in the user's own zone, so they are read as written and never moved to the browser's. */
const format = (date, options) => date.toLocaleString('en-US', {...options, timeZone: 'UTC'});

export const formatLongDay = (day) => format(dayAsDate(day), LONG_DAY);

export const formatShortDay = (day) => format(dayAsDate(day), SHORT_DAY);

export function formatTime(value) {
    const [, day, hour, minute] = LOCAL_TIME_PATTERN.exec(value) ?? [];

    return day ? format(new Date(`${day}T${hour}:${minute}:00Z`), {hour: 'numeric', minute: '2-digit'}) : '';
}

export function localDay(now = new Date()) {
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

function isEvent(event) {
    return typeof event?.id === 'string'
        && typeof event.start === 'string'
        && (event.allDay ? DAY_PATTERN.test(event.start) : LOCAL_TIME_PATTERN.test(event.start));
}

function toRow(event, now) {
    const startDay = dayOf(event.start);
    const endDay = dayOf(event.end) || startDay;
    const startsAt = event.allDay ? null : Date.parse(event.start);
    const endsAt = event.allDay ? null : Date.parse(event.end ?? event.start);
    const isToday = startDay === localDay(now);

    return {
        id: event.id,
        title: event.title,
        allDay: !!event.allDay,
        startDay,
        endDay,
        startTime: event.allDay ? null : formatTime(event.start),
        endTime: event.allDay || event.end === event.start ? null : formatTime(event.end),
        location: event.location || null,
        guests: Array.isArray(event.guests) ? event.guests : [],
        link: EVENT_LINK_PATTERN.test(event.link ?? '') ? event.link : null,
        isNow: !event.allDay && startsAt <= now.getTime() && now.getTime() < endsAt,
        isOver: !event.allDay && isToday && endsAt <= now.getTime(),
    };
}

/*
 * One group per day that has something on it. An event that began before the days asked for is listed on the first of them,
 * and whole-day events come before the timed ones.
 */
export function agendaDays(content, now = new Date()) {
    const days = new Map();

    (Array.isArray(content?.events) ? content.events : []).filter(isEvent).map((event) => toRow(event, now)).forEach((row) => {
        const day = DAY_PATTERN.test(content.from ?? '') && row.startDay < content.from ? content.from : row.startDay;

        days.set(day, [...(days.get(day) ?? []), row]);
    });

    return [...days.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([day, rows]) => ({
            day,
            isToday: day === localDay(now),
            rows: [...rows.filter((row) => row.allDay), ...rows.filter((row) => !row.allDay)],
        }));
}

export function rangeTitle(content) {
    const {from, to} = content;

    if (!DAY_PATTERN.test(from ?? '') || !DAY_PATTERN.test(to ?? '')) {
        return 'Calendar';
    }

    return from === to ? formatLongDay(from) : `${formatShortDay(from)} – ${formatShortDay(to)}`;
}

export function spanLabel(row) {
    if (row.startDay === row.endDay) {
        return null;
    }

    return row.allDay
        ? `${formatShortDay(row.startDay)} – ${formatShortDay(row.endDay)} · ${Math.round((dayAsDate(row.endDay) - dayAsDate(row.startDay)) / DAY_MILLISECONDS) + 1} days`
        : `Ends ${formatShortDay(row.endDay)}`;
}
