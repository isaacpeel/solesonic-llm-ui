import PropTypes from 'prop-types';
import CalendarCard from '../../calendar/CalendarCard.jsx';
import ScheduleCard from '../../schedule/ScheduleCard.jsx';
import BoxScoreCard from '../../stats/BoxScoreCard.jsx';
import LeadersCard from '../../stats/LeadersCard.jsx';
import PlayerCard from '../../stats/PlayerCard.jsx';
import StandingsCard from '../../stats/StandingsCard.jsx';
import TeamStatsCard from '../../stats/TeamStatsCard.jsx';
import {
    BOX_SCORE_ACTIVITY,
    CALENDAR_ACTIVITY,
    LEADERS_ACTIVITY,
    PLAYER_ACTIVITY,
    SCHEDULE_ACTIVITY,
    STANDINGS_ACTIVITY,
    TEAM_STATS_ACTIVITY,
} from '../activity/activityCards.js';

const CARDS = {
    [CALENDAR_ACTIVITY]: CalendarCard,
    [SCHEDULE_ACTIVITY]: ScheduleCard,
    [STANDINGS_ACTIVITY]: StandingsCard,
    [PLAYER_ACTIVITY]: PlayerCard,
    [TEAM_STATS_ACTIVITY]: TeamStatsCard,
    [LEADERS_ACTIVITY]: LeadersCard,
    [BOX_SCORE_ACTIVITY]: BoxScoreCard,
};

function MessageActivities({activities, onPreviewGame, previewBusy}) {
    return activities
        .filter(({activityType}) => CARDS[activityType])
        .map(({messageId, activityType, content}) => {
            const Card = CARDS[activityType];

            return <Card key={messageId} content={content} {...(activityType === SCHEDULE_ACTIVITY ? {onPreviewGame, previewBusy} : {})}/>;
        });
}

MessageActivities.propTypes = {
    activities: PropTypes.arrayOf(PropTypes.shape({
        messageId: PropTypes.string.isRequired,
        activityType: PropTypes.string.isRequired,
        content: PropTypes.object.isRequired,
    })).isRequired,
    onPreviewGame: PropTypes.func,
    previewBusy: PropTypes.bool,
};

export default MessageActivities;
