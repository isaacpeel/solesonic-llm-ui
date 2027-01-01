import PropTypes from 'prop-types';
import {LIVE, periodLabel, UPCOMING} from './scheduleGames.js';

const count = (values) => values.length;

function PeriodScores({teams}) {
    const periods = Math.max(...teams.map(({periods: scores}) => count(scores)), 4);

    return (
        <div className="game-periods">
            <table>
                <caption className="schedule-sr-only">Score by quarter</caption>
                <thead>
                    <tr>
                        <th scope="col"><span className="schedule-sr-only">Team</span></th>
                        {Array.from({length: periods}, (_, index) => <th scope="col" key={index}>{periodLabel(index)}</th>)}
                        <th scope="col">Total</th>
                    </tr>
                </thead>
                <tbody>
                    {teams.map((team) => (
                        <tr key={team.abbreviation}>
                            <th scope="row">{team.abbreviation}</th>
                            {Array.from({length: periods}, (_, index) => <td key={index}>{team.periods[index] ?? '–'}</td>)}
                            <td className="game-total">{team.score}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function TeamColumns({title, teams, listOf, empty, renderItem}) {
    if (!empty && teams.every((team) => count(listOf(team)) === 0)) {
        return null;
    }

    return (
        <div className="game-section">
            <h5>{title}</h5>
            <div className="game-columns">
                {teams.map((team) => (
                    <div key={team.abbreviation}>
                        <div className="game-column-team">{team.abbreviation}</div>
                        {count(listOf(team)) > 0
                            ? <ul>{listOf(team).map((item, index) => <li key={index}>{renderItem(item)}</li>)}</ul>
                            : <span className="game-muted">{empty || 'Not available'}</span>}
                    </div>
                ))}
            </div>
        </div>
    );
}

function GameDetails({id, details, updated, failed, onRetry, onPreview, previewBusy}) {
    if (failed) {
        return (
            <div className="game-details" id={id}>
                <div className="game-notice" role="status">
                    The details could not be loaded.
                    <button type="button" className="game-action" onClick={onRetry}>Try again</button>
                </div>
            </div>
        );
    }

    if (!details) {
        return (
            <div className="game-details" id={id}>
                <div className="game-notice" role="status">Loading details…</div>
            </div>
        );
    }

    const {away, home, phase, series} = details;
    const teams = [away, home];
    const hasPeriods = teams.some(({periods}) => count(periods) > 0);

    return (
        <div className="game-details" id={id}>
            {hasPeriods && <PeriodScores teams={teams}/>}

            <TeamColumns
                title={phase === UPCOMING ? 'Season leaders' : 'Top performers'}
                teams={teams}
                listOf={({leaders}) => leaders}
                renderItem={({category, player, value}) => (
                    <>
                        <span className="game-muted">{category}</span>
                        <span className="game-leader"><span>{player}</span><strong>{value}</strong></span>
                    </>
                )}
            />

            <TeamColumns
                title="Last five games"
                teams={teams}
                listOf={({lastFive}) => lastFive}
                renderItem={({result, score, opponent, away: isAway}) => (
                    <span className="game-result" data-result={result}>
                        <strong>{result}</strong> {score} <span className="game-muted">{isAway ? '@' : 'vs'} {opponent}</span>
                    </span>
                )}
            />

            {(phase === UPCOMING || phase === LIVE) && (
                <TeamColumns
                    title="Injuries"
                    teams={teams}
                    listOf={({injuries}) => injuries}
                    empty="None reported"
                    renderItem={({player, status, reason}) => (
                        <>
                            <span>{player}</span>
                            <span className="game-muted">{[status, reason].filter(Boolean).join(' · ')}</span>
                        </>
                    )}
                />
            )}

            {series && (
                <div className="game-section">
                    <h5>Season series</h5>
                    <span>{series}</span>
                </div>
            )}

            {phase === UPCOMING && onPreview && (
                <button type="button" className="game-action" onClick={onPreview} disabled={previewBusy}>Preview this game</button>
            )}

            {phase === LIVE && updated && <div className="game-muted">{`Updated ${updated}`}</div>}
        </div>
    );
}

const teamShape = PropTypes.shape({
    abbreviation: PropTypes.string.isRequired,
    score: PropTypes.string.isRequired,
    periods: PropTypes.arrayOf(PropTypes.string).isRequired,
    leaders: PropTypes.array.isRequired,
    injuries: PropTypes.array.isRequired,
    lastFive: PropTypes.array.isRequired,
});

PeriodScores.propTypes = {
    teams: PropTypes.arrayOf(teamShape).isRequired,
};

TeamColumns.propTypes = {
    title: PropTypes.string.isRequired,
    teams: PropTypes.arrayOf(teamShape).isRequired,
    listOf: PropTypes.func.isRequired,
    empty: PropTypes.string,
    renderItem: PropTypes.func.isRequired,
};

GameDetails.propTypes = {
    id: PropTypes.string.isRequired,
    details: PropTypes.shape({
        phase: PropTypes.string.isRequired,
        series: PropTypes.string.isRequired,
        away: teamShape.isRequired,
        home: teamShape.isRequired,
    }),
    updated: PropTypes.string,
    failed: PropTypes.bool,
    onRetry: PropTypes.func.isRequired,
    onPreview: PropTypes.func,
    previewBusy: PropTypes.bool,
};

export default GameDetails;
