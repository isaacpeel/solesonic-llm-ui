export const CALENDAR_ACTIVITY = 'calendar';
export const SCHEDULE_ACTIVITY = 'schedule';
export const STANDINGS_ACTIVITY = 'standings';
export const PLAYER_ACTIVITY = 'player';
export const TEAM_STATS_ACTIVITY = 'team-stats';
export const LEADERS_ACTIVITY = 'leaders';
export const BOX_SCORE_ACTIVITY = 'box-score';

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
