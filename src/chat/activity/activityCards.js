export const CALENDAR_ACTIVITY = 'calendar';
export const SCHEDULE_ACTIVITY = 'schedule';
export const STANDINGS_ACTIVITY = 'standings';
export const PLAYER_ACTIVITY = 'player';
export const TEAM_STATS_ACTIVITY = 'team-stats';
export const LEADERS_ACTIVITY = 'leaders';
export const BOX_SCORE_ACTIVITY = 'box-score';
export const WATCH_ACTIVITY = 'watch';
export const PRODUCTS_ACTIVITY = 'products';
export const RECIPE_ACTIVITY = 'recipe';
export const PLACES_ACTIVITY = 'places';
export const TOUR_DATES_ACTIVITY = 'tour-dates';
export const ITINERARY_ACTIVITY = 'itinerary';
export const LOG_ERRORS_ACTIVITY = 'log-errors';
export const LOG_HEALTH_ACTIVITY = 'log-health';
export const LOG_TIMELINE_ACTIVITY = 'log-timeline';
export const NETWORK_USAGE_ACTIVITY = 'network-usage';
export const ISSUES_ACTIVITY = 'issues';
export const PULL_REQUESTS_ACTIVITY = 'pull-requests';
export const CODE_REVIEW_ACTIVITY = 'code-review';
export const JOBS_ACTIVITY = 'jobs';

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

const isActivity = (value) => isRecord(value)
    && typeof value.messageId === 'string'
    && value.messageId.length > 0
    && typeof value.activityType === 'string'
    && isRecord(value.content);

export function activitiesOf(values) {
    return (Array.isArray(values) ? values : [])
        .filter(isActivity)
        .map(({messageId, activityType, content}) => ({messageId, activityType, content}));
}
