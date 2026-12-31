import {render, screen, fireEvent, within, renderHook, act} from '@testing-library/react';
import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {useState} from 'react';

import CalendarCard from '../../src/calendar/CalendarCard.jsx';
import ChatMessage from '../../src/chat/message/ChatMessage.jsx';
import MessageActivities from '../../src/chat/message/MessageActivities.jsx';
import chatService from '../../src/service/ChatService.js';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';

const meeting = (overrides = {}) => ({
    id: 'e1', title: 'Standup', allDay: false, start: '2027-01-15T09:00:00-07:00', end: '2027-01-15T09:30:00-07:00', guests: [], ...overrides,
});

const oneDay = (...events) => ({from: '2027-01-15', to: '2027-01-15', cutShort: false, events});

const activity = {messageId: 'a1', activityType: 'calendar', content: oneDay(meeting())};

describe('CalendarCard', () => {
    beforeEach(() => {
        vi.useFakeTimers({toFake: ['Date']});
        vi.setSystemTime(new Date('2027-01-15T16:10:00Z'));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('shows the times as the API wrote them, whatever zone the browser is in', () => {
        render(<CalendarCard content={oneDay(meeting({location: 'Room 4', guests: ['Dana']}))}/>);

        const card = screen.getByRole('region', {name: 'Friday, January 15'});
        expect(within(card).getByText('9:00 AM')).not.toBeNull();
        expect(within(card).getByText('9:30 AM')).not.toBeNull();
        expect(within(card).getByText('Room 4')).not.toBeNull();
        expect(within(card).getByText('1 event')).not.toBeNull();
    });

    it('marks what is on now', () => {
        render(<CalendarCard content={oneDay(meeting(), meeting({id: 'e2', title: 'Lunch', start: '2027-01-15T12:00:00-07:00', end: '2027-01-15T13:00:00-07:00'}))}/>);

        expect(screen.getByText('Standup').closest('li').dataset.state).toBe('now');
        expect(screen.getByText('Lunch').closest('li').dataset.state).toBeUndefined();
    });

    it('puts a longer all-day event first, on the first day asked for', () => {
        render(<CalendarCard content={oneDay(meeting(), {id: 'e2', title: 'Holiday', allDay: true, start: '2027-01-13', end: '2027-01-17', guests: []})}/>);

        const rows = screen.getAllByRole('listitem');
        expect(rows[0].textContent).toContain('All day');
        expect(rows[0].textContent).toContain('Wed, Jan 13 – Sun, Jan 17 · 5 days');
        expect(rows[1].textContent).toContain('Standup');
    });

    it('links only to Google', () => {
        render(<CalendarCard content={oneDay(meeting({link: 'https://www.google.com/calendar/event?eid=1'}), meeting({id: 'e2', title: 'Odd', link: 'javascript:alert(1)'}))}/>);

        expect(screen.getAllByRole('link')).toHaveLength(1);
        expect(screen.getByRole('link', {name: 'Standup'}).getAttribute('rel')).toBe('noopener noreferrer');
    });

    it('groups several days and folds a long list', () => {
        const events = Array.from({length: 12}, (_, index) => meeting({
            id: `e${index}`, title: `Event ${index}`,
            start: `2027-01-${15 + Math.floor(index / 4)}T0${1 + (index % 4)}:00:00-07:00`,
            end: `2027-01-${15 + Math.floor(index / 4)}T0${1 + (index % 4)}:30:00-07:00`,
        }));
        render(<CalendarCard content={{from: '2027-01-15', to: '2027-01-21', cutShort: false, events}}/>);

        expect(screen.getByRole('region', {name: 'Fri, Jan 15 – Thu, Jan 21'})).not.toBeNull();
        expect(screen.getAllByRole('listitem')).toHaveLength(8);
        fireEvent.click(screen.getByRole('button', {name: 'Show all 12 events'}));
        expect(screen.getAllByRole('listitem')).toHaveLength(12);
        expect(screen.getByText('Sunday, January 17')).not.toBeNull();
    });

    it('ignores what it cannot read and any card it does not know', () => {
        const {container} = render(<>
            <CalendarCard content={{events: [{id: 'x'}, null]}}/>
            <MessageActivities activities={[{messageId: 'a2', activityType: 'chart', content: {}}]}/>
        </>);

        expect(container.textContent).toBe('');
    });
});

describe('the calendar in a turn', () => {
    it('can be the whole reply', () => {
        const {container} = render(<ChatMessage message={{type: 'ASSISTANT', messageId: 'm1', text: '', activities: [activity]}}/>);

        expect(screen.getByTestId('calendar-card')).not.toBeNull();
        expect(screen.queryByText('Thinking')).toBeNull();
        expect(container.querySelector('.markdown-body')).toBeNull();
    });

    it('takes a card from the stream and again from the finished message', () => {
        const attachActivities = vi.fn();

        chatService.handleStreamChunk({event: 'ACTIVITY_SNAPSHOT', data: JSON.stringify({type: 'ACTIVITY_SNAPSHOT', ...activity})}, {attachActivities});
        expect(attachActivities).toHaveBeenLastCalledWith([activity]);

        chatService.handleStreamChunk({event: 'RUN_FINISHED', data: JSON.stringify({result: {message: {message: 'One meeting.', activities: [activity]}}})}, {
            attachActivities, ensureChatIdFromResponse: vi.fn(), finalizeLastAIMessage: vi.fn(), setActiveElicitation: vi.fn(), setElicitationSubmitting: vi.fn(),
        });
        expect(attachActivities).toHaveBeenCalledTimes(2);
        expect(attachActivities).toHaveBeenLastCalledWith([activity]);
    });

    it('is on the reply once, however often it arrives', () => {
        const {result} = renderHook(() => {
            const [history, setChatHistory] = useState([{type: 'ASSISTANT', text: '', isStreaming: true}]);

            return {history, ...useChatHistoryMutations({setChatHistory, setChatId: vi.fn(), adoptedChatIdRef: {current: null}})};
        });

        act(() => result.current.upsertActivities([activity]));
        act(() => result.current.upsertActivities([activity]));

        expect(result.current.history[0].activities).toEqual([activity]);
    });
});
