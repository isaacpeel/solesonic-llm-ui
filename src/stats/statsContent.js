import {badgeOf} from '../schedule/scheduleGames.js';

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const textOf = (value) => (typeof value === 'string' ? value.trim() : '');

const listOf = (values) => (Array.isArray(values) ? values.filter((value) => typeof value === 'object' && value !== null) : []);

const textsOf = (value, fields) => Object.fromEntries(fields.map((field) => [field, textOf(value?.[field])]));

const teamOf = (team) => ({
    abbreviation: textOf(team?.abbreviation),
    name: textOf(team?.name) || textOf(team?.abbreviation),
    badge: badgeOf(team?.color),
});

const statsOf = (stats) => listOf(stats)
    .map((stat) => textsOf(stat, ['label', 'name', 'value', 'career']))
    .filter(({label, value}) => label && value);

const headerOf = (content) => textsOf(content, ['title', 'season']);

export function standingsOf(content) {
    const conferences = listOf(content?.conferences)
        .map(({name, teams}) => ({
            name: textOf(name),
            teams: listOf(teams)
                .map((team) => ({
                    ...teamOf(team),
                    ...textsOf(team, ['seed', 'wins', 'losses', 'winPercent', 'gamesBehind', 'lastTen', 'streak']),
                    asked: team.asked === true,
                }))
                .filter((team) => team.name),
        }))
        .filter(({name, teams}) => name && teams.length > 0);

    return {...headerOf(content), conferences};
}

export function playersOf(content) {
    const players = listOf(content?.players)
        .map((player) => ({
            ...textsOf(player, ['id', 'name', 'jersey', 'position', 'height', 'weight', 'age', 'experience', 'draft', 'birthplace']),
            team: teamOf(player.team),
            stats: statsOf(player.stats),
            games: listOf(player.games)
                .map((game) => ({...textsOf(game, ['day', 'opponent', 'result', 'score']), away: game.away === true, stats: statsOf(game.stats)}))
                .filter(({day}) => DAY_PATTERN.test(day)),
        }))
        .filter(({name, stats}) => name && stats.length > 0);

    return {...headerOf(content), players};
}

export function teamStatsOf(content) {
    const teams = listOf(content?.teams)
        .map((team) => ({...teamOf(team), ...textsOf(team, ['record', 'standing']), stats: statsOf(team.stats)}))
        .filter(({name, stats}) => name && stats.length > 0);

    return {...headerOf(content), teams};
}

export function leadersOf(content) {
    const categories = listOf(content?.categories)
        .map(({name, leaders}) => ({
            name: textOf(name),
            leaders: listOf(leaders)
                .map((leader) => ({...textsOf(leader, ['player', 'value']), team: teamOf(leader.team)}))
                .filter(({player, value}) => player && value),
        }))
        .filter(({name, leaders}) => name && leaders.length > 0);

    return {...headerOf(content), categories};
}
