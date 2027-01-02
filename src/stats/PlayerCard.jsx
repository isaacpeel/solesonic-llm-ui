import PropTypes from 'prop-types';
import {formatShortDay} from '../calendar/calendarAgenda.js';
import {StatComparison, StatsCard, StatTiles, TeamBadge} from './StatsParts.jsx';
import {playersOf} from './statsContent.js';

function RecentGames({games}) {
    const columns = games[0].stats;

    return (
        <div className="stats-section">
            <h4>Last {games.length === 1 ? 'game' : `${games.length} games`}</h4>
            <div className="stats-scroll">
                <table className="stats-table">
                    <thead>
                        <tr>
                            <th scope="col">Game</th>
                            <th scope="col">Result</th>
                            {columns.map(({label, name}) => <th scope="col" key={label}><abbr title={name}>{label}</abbr></th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {games.map(({day, away, opponent, result, score, stats}) => (
                            <tr key={`${day}-${opponent}`}>
                                <th scope="row">
                                    {`${away ? 'at' : 'vs'} ${opponent}`}
                                    <span className="stats-muted">{formatShortDay(day)}</span>
                                </th>
                                <td><strong data-result={result}>{result}</strong>{` ${score}`}</td>
                                {columns.map(({label}) => <td key={label}>{stats.find((stat) => stat.label === label)?.value ?? '–'}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

function Player({player}) {
    const {name, jersey, position, team, height, weight, age, experience, draft, birthplace, stats, games} = player;
    const facts = [['Height', height], ['Weight', weight], ['Age', age], ['Experience', experience], ['Draft', draft], ['From', birthplace]]
        .filter(([, value]) => value);

    return (
        <>
            <div className="stats-player">
                <TeamBadge team={team}/>
                <div>
                    <div className="stats-player-name">{name}</div>
                    <div className="stats-muted">{[team.name, jersey && `#${jersey}`, position].filter(Boolean).join(' · ')}</div>
                </div>
            </div>
            <StatTiles stats={stats}/>
            {games.length > 0 && <RecentGames games={games}/>}
            {facts.length > 0 && (
                <dl className="stats-facts">
                    {facts.map(([label, value]) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>{value}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </>
    );
}

function PlayerCard({content}) {
    const {title, season, players} = playersOf(content);

    if (players.length === 0) {
        return null;
    }

    return (
        <StatsCard title={players.length === 1 ? 'Player' : title || 'Player comparison'} season={season} testId="player-card">
            {players.length === 1
                ? <Player player={players[0]}/>
                : <StatComparison sides={players.map(({id, name, position, team, stats}) => ({key: id || name, name, detail: position, team, stats}))}/>}
        </StatsCard>
    );
}

RecentGames.propTypes = {games: PropTypes.array.isRequired};

Player.propTypes = {player: PropTypes.object.isRequired};

PlayerCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, season: PropTypes.string, players: PropTypes.array}).isRequired,
};

export default PlayerCard;
