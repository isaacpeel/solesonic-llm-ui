import PropTypes from 'prop-types';
import {StatsCard, TeamBadge} from './StatsParts.jsx';
import {leadersOf} from './statsContent.js';

function LeadersCard({content}) {
    const {title, season, categories} = leadersOf(content);

    if (categories.length === 0) {
        return null;
    }

    return (
        <StatsCard title={title || 'Leaders'} season={season} testId="leaders-card">
            <div className="leaders-grid">
                {categories.map(({name, leaders}) => (
                    <div className="leaders-category" key={name}>
                        <h4>{name}</h4>
                        <ol>
                            {leaders.map(({player, team, value}) => (
                                <li key={player}>
                                    <TeamBadge team={team}/>
                                    <span className="leaders-player">{player}</span>
                                    <span className="leaders-value">{value}</span>
                                </li>
                            ))}
                        </ol>
                    </div>
                ))}
            </div>
        </StatsCard>
    );
}

LeadersCard.propTypes = {
    content: PropTypes.shape({title: PropTypes.string, season: PropTypes.string, categories: PropTypes.array}).isRequired,
};

export default LeadersCard;
