import {useState} from 'react';
import PropTypes from 'prop-types';
import {StatsCard, TeamBadge} from './StatsParts.jsx';
import {standingsOf} from './statsContent.js';

const LAST_PLAYOFF_SEED = '6';
const LAST_PLAY_IN_SEED = '10';

const ZONE_ENDS = {[LAST_PLAYOFF_SEED]: 'playoffs', [LAST_PLAY_IN_SEED]: 'play-in'};

function StandingsCard({content}) {
    const {title, season, conferences} = standingsOf(content);
    const [chosen, setChosen] = useState(0);

    if (conferences.length === 0) {
        return null;
    }

    const shown = conferences[chosen] ?? conferences[0];

    return (
        <StatsCard title={conferences.length === 1 ? shown.name : title || 'Standings'} season={season} testId="standings-card">
            {conferences.length > 1 && (
                <div className="stats-switch" role="group" aria-label="Conference">
                    {conferences.map((conference, index) => (
                        <button type="button" key={conference.name} aria-pressed={conference === shown} onClick={() => setChosen(index)}>
                            {conference.name.replace(/ Conference$/, '')}
                        </button>
                    ))}
                </div>
            )}
            <table className="stats-table standings-table" aria-label={shown.name}>
                <thead>
                    <tr>
                        <th scope="col"><abbr title="Seed">#</abbr></th>
                        <th scope="col">Team</th>
                        <th scope="col"><abbr title="Wins">W</abbr></th>
                        <th scope="col"><abbr title="Losses">L</abbr></th>
                        <th scope="col" className="stats-wide"><abbr title="Winning percentage">PCT</abbr></th>
                        <th scope="col"><abbr title="Games behind">GB</abbr></th>
                        <th scope="col" className="stats-wide"><abbr title="Last ten games">L10</abbr></th>
                        <th scope="col"><abbr title="Streak">STRK</abbr></th>
                    </tr>
                </thead>
                <tbody>
                    {shown.teams.map((team) => (
                        <tr key={team.name} data-asked={team.asked || undefined} data-zone-end={ZONE_ENDS[team.seed]}>
                            <td className="stats-muted">{team.seed}</td>
                            <th scope="row">
                                <span className="stats-team">
                                    <TeamBadge team={team}/>
                                    <span className="stats-team-name">{team.name}</span>
                                </span>
                            </th>
                            <td>{team.wins}</td>
                            <td>{team.losses}</td>
                            <td className="stats-wide">{team.winPercent}</td>
                            <td>{team.gamesBehind}</td>
                            <td className="stats-wide">{team.lastTen}</td>
                            <td data-result={team.streak.charAt(0)}>{team.streak}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {shown.teams.some(({seed}) => seed) && (
                <footer className="stats-card-footer">Seeds 1–6 make the playoffs, 7–10 the play-in</footer>
            )}
        </StatsCard>
    );
}

StandingsCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, season: PropTypes.string, conferences: PropTypes.array}).isRequired,
};

export default StandingsCard;
