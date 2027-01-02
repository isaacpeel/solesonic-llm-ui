import {formatLongDay} from '../calendar/calendarAgenda.js';

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_PATTERN = /^[0-9a-f]{6}$/i;
export const LIVE_FOR_MILLISECONDS = 15 * 60 * 1000;
const LIGHT_LUMINANCE = 0.25;

export const NBA_COMMAND = 'nba';

export const LIVE = 'live';
export const OVER = 'over';
export const UPCOMING = 'upcoming';

const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

const textsOf = (values) => (Array.isArray(values) ? values.map(textOf).filter(Boolean) : []);

export function zoneOf(timeZone) {
    try {
        return new Intl.DateTimeFormat('en-US', {timeZone: timeZone || undefined}).resolvedOptions().timeZone;
    } catch {
        return new Intl.DateTimeFormat('en-US').resolvedOptions().timeZone;
    }
}

const dayIn = (date, timeZone) => {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit'})
        .formatToParts(date)
        .map(({type, value}) => [type, value]));

    return `${parts.year}-${parts.month}-${parts.day}`;
};

const timeIn = (date, timeZone, options = {}) => date.toLocaleTimeString('en-US', {timeZone, hour: 'numeric', minute: '2-digit', ...options});

function zoneName(date, timeZone) {
    return new Intl.DateTimeFormat('en-US', {timeZone, timeZoneName: 'short'})
        .formatToParts(date)
        .find(({type}) => type === 'timeZoneName')?.value ?? '';
}

function inkOn(color) {
    const [red, green, blue] = [0, 2, 4]
        .map((index) => parseInt(color.slice(index, index + 2), 16) / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue > LIGHT_LUMINANCE ? '#111111' : '#ffffff';
}

export const badgeOf = (color) => (COLOR_PATTERN.test(color ?? '') ? {backgroundColor: `#${color}`, color: inkOn(color)} : undefined);

function toTeam(team) {
    const abbreviation = textOf(team?.abbreviation);

    return {
        abbreviation,
        name: textOf(team?.name) || abbreviation,
        record: textOf(team?.record),
        badge: badgeOf(team?.color),
        score: textOf(team?.score),
        winner: team?.winner === true,
    };
}

export const phaseOf = (state) => (state === 'in' ? LIVE : state === 'post' ? OVER : UPCOMING);

function toGame(game, timeZone) {
    const start = new Date(textOf(game?.start));
    const away = toTeam(game?.away);
    const home = toTeam(game?.home);

    if (!textOf(game?.id) || Number.isNaN(start.getTime()) || !away.name || !home.name) {
        return null;
    }

    const timeSet = game.timeSet !== false;

    return {
        id: game.id,
        start,
        day: !timeSet && DAY_PATTERN.test(game.day ?? '') ? game.day : dayIn(start, timeZone),
        time: timeSet ? timeIn(start, timeZone) : 'TBD',
        phase: phaseOf(game.state),
        status: textOf(game.status),
        away,
        home,
        venue: textOf(game.venue),
        broadcasts: textsOf(game.broadcasts),
        note: textOf(game.note),
    };
}

export function scheduleOf(content, now = new Date()) {
    const timeZone = zoneOf(content?.timeZone);
    const games = (Array.isArray(content?.games) ? content.games : []).map((game) => toGame(game, timeZone)).filter(Boolean);
    const today = dayIn(now, timeZone);
    const asOf = new Date(textOf(content?.asOf));
    const hasAsOf = !Number.isNaN(asOf.getTime());
    const hasLive = games.some(({phase}) => phase === LIVE);
    const days = [...new Set(games.map(({day}) => day))]
        .map((day) => ({day, label: formatLongDay(day), isToday: day === today, games: games.filter((game) => game.day === day)}));

    return {
        title: textOf(content?.title) || 'Schedule',
        timeZone,
        zone: games.length > 0 ? zoneName(games[0].start, timeZone) : '',
        days,
        total: games.length,
        isLive: hasLive && hasAsOf && now.getTime() - asOf.getTime() < LIVE_FOR_MILLISECONDS,
        scoresAsOf: hasLive && hasAsOf
            ? timeIn(asOf, timeZone, {...(dayIn(asOf, timeZone) === today ? {} : {month: 'short', day: 'numeric'}), timeZoneName: 'short'})
            : null,
    };
}

export function firstGames(days, limit) {
    let left = limit;

    return days
        .map((group) => {
            const games = group.games.slice(0, Math.max(left, 0));
            left -= games.length;

            return {...group, games};
        })
        .filter(({games}) => games.length > 0);
}

const recordsOf = (values, fields) => (Array.isArray(values) ? values : [])
    .map((value) => Object.fromEntries(fields.map((field) => [field, textOf(value?.[field])])));

const toTeamDetails = (team) => ({
    abbreviation: textOf(team?.abbreviation),
    score: textOf(team?.score),
    winner: team?.winner === true,
    periods: textsOf(team?.periods),
    leaders: recordsOf(team?.leaders, ['category', 'player', 'value']),
    injuries: recordsOf(team?.injuries, ['player', 'status', 'reason']),
    lastFive: recordsOf(team?.lastFive, ['result', 'score', 'opponent'])
        .map((result, index) => ({...result, away: team.lastFive[index]?.away === true})),
});

export function gameDetailsOf(payload) {
    return {
        phase: phaseOf(payload?.state),
        status: textOf(payload?.status),
        asOf: new Date(textOf(payload?.asOf)),
        away: toTeamDetails(payload?.away),
        home: toTeamDetails(payload?.home),
        series: textOf(payload?.series),
    };
}

/* An old card shows the game as it is now once its details are read. */
export function updatedGame(game, details) {
    const withScore = (team, {score, winner}) => ({...team, score, winner});

    return details
        ? {...game, phase: details.phase, status: details.status, away: withScore(game.away, details.away), home: withScore(game.home, details.home)}
        : game;
}

export const updatedAt = ({asOf}, timeZone) => (Number.isNaN(asOf.getTime()) ? '' : timeIn(asOf, timeZone));

export function periodLabel(index) {
    if (index < 4) {
        return `Q${index + 1}`;
    }

    return index === 4 ? 'OT' : `${index - 3}OT`;
}

export const previewRequest = (game) => `Preview the ${game.away.name} at ${game.home.name} game on ${formatLongDay(game.day)}.`;
