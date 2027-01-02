import PropTypes from 'prop-types';
import {StatComparison, StatsCard, StatTiles, TeamBadge} from './StatsParts.jsx';
import {teamStatsOf} from './statsContent.js';

function TeamStatsCard({content}) {
    const {title, season, teams} = teamStatsOf(content);

    if (teams.length === 0) {
        return null;
    }

    const [team] = teams;

    return (
        <StatsCard title={teams.length === 1 ? 'Team statistics' : title || 'Team comparison'} season={season} testId="team-stats-card">
            {teams.length === 1 ? (
                <>
                    <div className="stats-player">
                        <TeamBadge team={team}/>
                        <div>
                            <div className="stats-player-name">{team.name}</div>
                            <div className="stats-muted">{[team.record, team.standing].filter(Boolean).join(' · ')}</div>
                        </div>
                    </div>
                    <StatTiles stats={team.stats}/>
                </>
            ) : (
                <StatComparison sides={teams.map((side) => ({key: side.name, name: side.name, detail: side.record, team: side, stats: side.stats}))}/>
            )}
        </StatsCard>
    );
}

TeamStatsCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, season: PropTypes.string, teams: PropTypes.array}).isRequired,
};

export default TeamStatsCard;
