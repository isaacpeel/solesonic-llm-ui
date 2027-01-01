import PropTypes from 'prop-types';
import CalendarCard from '../../calendar/CalendarCard.jsx';
import ScheduleCard from '../../schedule/ScheduleCard.jsx';
import {CALENDAR_ACTIVITY, SCHEDULE_ACTIVITY} from '../activity/activityCards.js';

const CARDS = {
    [CALENDAR_ACTIVITY]: CalendarCard,
    [SCHEDULE_ACTIVITY]: ScheduleCard,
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
