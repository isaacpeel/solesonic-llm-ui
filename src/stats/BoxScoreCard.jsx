import {useState} from 'react';
import PropTypes from 'prop-types';
import {formatShortDay} from '../calendar/calendarAgenda.js';
import {periodLabel} from '../schedule/scheduleGames.js';
import {StatsCard, Switch, TeamBadge} from './StatsParts.jsx';
import {boxScoreOf} from './statsContent.js';

const QUARTERS = 4;

function Score({sides}) {
    const periods = Array.from({length: Math.max(QUARTERS, ...sides.map((side) => side.periods.length))}, (_, index) => index);

    return (
        <div className="stats-scroll">
            <table className="stats-table box-score-periods" aria-label="Score by quarter">
                <thead>
                    <tr>
                        <th scope="col"><span className="stats-sr-only">Team</span></th>
                        {periods.map((period) => <th scope="col" key={period}>{periodLabel(period)}</th>)}
                        <th scope="col">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {sides.map((side) => (
                        <tr key={side.name} data-winner={side.winner || undefined}>
                            <th scope="row">
                                <span className="stats-team">
                                    <TeamBadge team={side}/>
                                    <span className="box-score-team">{side.name}</span>
                                </span>
                            </th>
                            {periods.map((period) => <td key={period}>{side.periods[period] || '–'}</td>)}
                            <td className="box-score-total">
                                {side.score}
                                {side.winner && <span className="stats-sr-only"> (won)</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Players({side, columns}) {
    const groups = [['Starters', side.players.filter(({starter}) => starter)], ['Bench', side.players.filter(({starter}) => !starter)]]
        .filter(([, players]) => players.length > 0);

    return (
        <div className="stats-scroll" role="region" aria-label={`${side.name} players`} tabIndex={0}>
            <table className="stats-table box-score-players">
                {groups.map(([group, players], index) => (
                    <tbody key={group}>
                        <tr className="box-score-group">
                            <th scope="col">{group}</th>
                            {columns.map(({label, name}) => (
                                <th scope="col" key={label}>{index === 0 ? <abbr title={name}>{label}</abbr> : <span className="stats-sr-only">{label}</span>}</th>
                            ))}
                        </tr>
                        {players.map(({name, position, stats}) => (
                            <tr key={name}>
                                <th scope="row">{name} <span className="box-score-position">{position}</span></th>
                                {columns.map(({label}, column) => <td key={label} data-stat={label}>{stats[column] || '–'}</td>)}
                            </tr>
                        ))}
                    </tbody>
                ))}
                {side.totals.length > 0 && (
                    <tfoot>
                        <tr>
                            <th scope="row">Team</th>
                            {columns.map(({label}, column) => <td key={label}>{side.totals[column]}</td>)}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}

function BoxScoreCard({content}) {
    const {title, status, venue, day, isLive, asOf, columns, sides} = boxScoreOf(content);
    const [chosen, setChosen] = useState(0);

    if (columns.length === 0 || sides.some(({name, players}) => !name || players.length === 0)) {
        return null;
    }

    const side = sides[chosen];
    const where = [day && formatShortDay(day), venue].filter(Boolean).join(' · ');

    return (
        <StatsCard title={title || 'Box score'} season="" testId="box-score-card">
            <div className="box-score-status">
                {isLive && <span className="stats-live">Live</span>}
                <strong>{status}</strong>
                {where && <span className="stats-muted">{where}</span>}
            </div>
            <Score sides={sides}/>
            <div className="stats-section">
                <Switch label="Team" options={sides.map(({name}) => name)} chosen={chosen} onChoose={setChosen}/>
                <Players key={side.name} side={side} columns={columns}/>
            </div>
            {side.didNotPlay.length > 0 && <div className="stats-card-footer">{`Did not play: ${side.didNotPlay.join(', ')}`}</div>}
            {asOf && <footer className="stats-card-footer">{`As of ${asOf}`}</footer>}
        </StatsCard>
    );
}

const sideShape = PropTypes.shape({
    name: PropTypes.string.isRequired,
    score: PropTypes.string.isRequired,
    periods: PropTypes.arrayOf(PropTypes.string).isRequired,
    totals: PropTypes.arrayOf(PropTypes.string).isRequired,
    players: PropTypes.array.isRequired,
});

Score.propTypes = {sides: PropTypes.arrayOf(sideShape).isRequired};

Players.propTypes = {side: sideShape.isRequired, columns: PropTypes.array.isRequired};

BoxScoreCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, columns: PropTypes.array, away: PropTypes.object, home: PropTypes.object}).isRequired,
};

export default BoxScoreCard;
