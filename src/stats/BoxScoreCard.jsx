import {useState} from 'react';
import PropTypes from 'prop-types';
import useLiveBoxScore from '../hooks/useLiveBoxScore.js';
import {formatShortDay} from '../calendar/calendarAgenda.js';
import {periodLabel} from '../schedule/scheduleGames.js';
import {StatsCard, Switch, TeamBadge} from './StatsParts.jsx';
import {boxScoreOf} from './statsContent.js';

const QUARTERS = 4;

function Changing({value, flashes}) {
    const [shown, setShown] = useState(value);
    const [changes, setChanges] = useState(0);

    if (value !== shown) {
        setShown(value);
        setChanges(flashes ? changes + 1 : 0);
    }

    return <span key={changes} className={changes > 0 ? 'stats-flash' : undefined}>{value}</span>;
}

function Score({sides, flashes}) {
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
                            {periods.map((period) => <td key={period}><Changing value={side.periods[period] || '–'} flashes={flashes}/></td>)}
                            <td className="box-score-total">
                                <Changing value={side.score} flashes={flashes}/>
                                {side.winner && <span className="stats-sr-only"> (won)</span>}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function Players({side, columns, flashes}) {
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
                                {columns.map(({label}, column) => (
                                    <td key={label} data-stat={label}><Changing value={stats[column] || '–'} flashes={flashes}/></td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                ))}
                {side.totals.length > 0 && (
                    <tfoot>
                        <tr>
                            <th scope="row">Team</th>
                            {columns.map(({label}, column) => <td key={label}><Changing value={side.totals[column] ?? ''} flashes={flashes}/></td>)}
                        </tr>
                    </tfoot>
                )}
            </table>
        </div>
    );
}

function BoxScoreCard({content: shownContent}) {
    const {content, changing} = useLiveBoxScore(shownContent);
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
            <Score sides={sides} flashes={changing}/>
            <div className="stats-section">
                <Switch label="Team" options={sides.map(({name}) => name)} chosen={chosen} onChoose={setChosen}/>
                <Players key={side.name} side={side} columns={columns} flashes={changing}/>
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

Changing.propTypes = {value: PropTypes.string.isRequired, flashes: PropTypes.bool.isRequired};

Score.propTypes = {sides: PropTypes.arrayOf(sideShape).isRequired, flashes: PropTypes.bool.isRequired};

Players.propTypes = {side: sideShape.isRequired, columns: PropTypes.array.isRequired, flashes: PropTypes.bool.isRequired};

BoxScoreCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, columns: PropTypes.array, away: PropTypes.object, home: PropTypes.object}).isRequired,
};

export default BoxScoreCard;
