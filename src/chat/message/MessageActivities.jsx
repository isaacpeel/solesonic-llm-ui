import PropTypes from 'prop-types';
import CalendarCard from '../../calendar/CalendarCard.jsx';
import CodeReviewCard from '../../cards/CodeReviewCard.jsx';
import IssuesCard from '../../cards/IssuesCard.jsx';
import ItineraryCard from '../../cards/ItineraryCard.jsx';
import JobsCard from '../../cards/JobsCard.jsx';
import LogErrorsCard from '../../cards/LogErrorsCard.jsx';
import LogHealthCard from '../../cards/LogHealthCard.jsx';
import LogTimelineCard from '../../cards/LogTimelineCard.jsx';
import NetworkUsageCard from '../../cards/NetworkUsageCard.jsx';
import PlacesCard from '../../cards/PlacesCard.jsx';
import ProductsCard from '../../cards/ProductsCard.jsx';
import PullRequestsCard from '../../cards/PullRequestsCard.jsx';
import RecipeCard from '../../cards/RecipeCard.jsx';
import TourDatesCard from '../../cards/TourDatesCard.jsx';
import WatchCard from '../../cards/WatchCard.jsx';
import ScheduleCard from '../../schedule/ScheduleCard.jsx';
import BoxScoreCard from '../../stats/BoxScoreCard.jsx';
import LeadersCard from '../../stats/LeadersCard.jsx';
import PlayerCard from '../../stats/PlayerCard.jsx';
import StandingsCard from '../../stats/StandingsCard.jsx';
import TeamStatsCard from '../../stats/TeamStatsCard.jsx';
import {
    BOX_SCORE_ACTIVITY,
    CALENDAR_ACTIVITY,
    CODE_REVIEW_ACTIVITY,
    ISSUES_ACTIVITY,
    ITINERARY_ACTIVITY,
    JOBS_ACTIVITY,
    LEADERS_ACTIVITY,
    LOG_ERRORS_ACTIVITY,
    LOG_HEALTH_ACTIVITY,
    LOG_TIMELINE_ACTIVITY,
    NETWORK_USAGE_ACTIVITY,
    PLACES_ACTIVITY,
    PLAYER_ACTIVITY,
    PRODUCTS_ACTIVITY,
    PULL_REQUESTS_ACTIVITY,
    RECIPE_ACTIVITY,
    SCHEDULE_ACTIVITY,
    STANDINGS_ACTIVITY,
    TEAM_STATS_ACTIVITY,
    TOUR_DATES_ACTIVITY,
    WATCH_ACTIVITY,
} from '../activity/activityCards.js';

const CARDS = {
    [CALENDAR_ACTIVITY]: CalendarCard,
    [SCHEDULE_ACTIVITY]: ScheduleCard,
    [STANDINGS_ACTIVITY]: StandingsCard,
    [PLAYER_ACTIVITY]: PlayerCard,
    [TEAM_STATS_ACTIVITY]: TeamStatsCard,
    [LEADERS_ACTIVITY]: LeadersCard,
    [BOX_SCORE_ACTIVITY]: BoxScoreCard,
    [WATCH_ACTIVITY]: WatchCard,
    [PRODUCTS_ACTIVITY]: ProductsCard,
    [RECIPE_ACTIVITY]: RecipeCard,
    [PLACES_ACTIVITY]: PlacesCard,
    [TOUR_DATES_ACTIVITY]: TourDatesCard,
    [ITINERARY_ACTIVITY]: ItineraryCard,
    [LOG_ERRORS_ACTIVITY]: LogErrorsCard,
    [LOG_HEALTH_ACTIVITY]: LogHealthCard,
    [LOG_TIMELINE_ACTIVITY]: LogTimelineCard,
    [NETWORK_USAGE_ACTIVITY]: NetworkUsageCard,
    [ISSUES_ACTIVITY]: IssuesCard,
    [PULL_REQUESTS_ACTIVITY]: PullRequestsCard,
    [CODE_REVIEW_ACTIVITY]: CodeReviewCard,
    [JOBS_ACTIVITY]: JobsCard,
};

function MessageActivities({activities, onPreviewGame, onJobReply, previewBusy}) {
    const actionsOf = {
        [SCHEDULE_ACTIVITY]: {onPreviewGame, previewBusy},
        [JOBS_ACTIVITY]: {onReply: onJobReply, busy: previewBusy},
    };

    return activities
        .filter(({activityType}) => CARDS[activityType])
        .map(({messageId, activityType, content}) => {
            const Card = CARDS[activityType];

            return <Card key={messageId} content={content} {...actionsOf[activityType]}/>;
        });
}

MessageActivities.propTypes = {
    activities: PropTypes.arrayOf(PropTypes.shape({
        messageId: PropTypes.string.isRequired,
        activityType: PropTypes.string.isRequired,
        content: PropTypes.object.isRequired,
    })).isRequired,
    onPreviewGame: PropTypes.func,
    onJobReply: PropTypes.func,
    previewBusy: PropTypes.bool,
};

export default MessageActivities;
