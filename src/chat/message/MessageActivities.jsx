import PropTypes from 'prop-types';
import CalendarCard from '../../calendar/CalendarCard.jsx';
import {CALENDAR_ACTIVITY} from '../activity/activityCards.js';

const CARDS = {
    [CALENDAR_ACTIVITY]: CalendarCard,
};

function MessageActivities({activities}) {
    return activities
        .filter(({activityType}) => CARDS[activityType])
        .map(({messageId, activityType, content}) => {
            const Card = CARDS[activityType];

            return <Card key={messageId} content={content}/>;
        });
}

MessageActivities.propTypes = {
    activities: PropTypes.arrayOf(PropTypes.shape({
        messageId: PropTypes.string.isRequired,
        activityType: PropTypes.string.isRequired,
        content: PropTypes.object.isRequired,
    })).isRequired,
};

export default MessageActivities;
