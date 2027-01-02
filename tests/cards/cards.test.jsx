import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

import ChatMessage from '../../src/chat/message/ChatMessage.jsx';
import {formatAmount, formatBytes, formatMoment, urlOf} from '../../src/cards/cardContent.js';
import CodeReviewCard from '../../src/cards/CodeReviewCard.jsx';
import IssuesCard from '../../src/cards/IssuesCard.jsx';
import ItineraryCard from '../../src/cards/ItineraryCard.jsx';
import JobsCard from '../../src/cards/JobsCard.jsx';
import LogErrorsCard from '../../src/cards/LogErrorsCard.jsx';
import LogHealthCard from '../../src/cards/LogHealthCard.jsx';
import LogTimelineCard from '../../src/cards/LogTimelineCard.jsx';
import NetworkUsageCard from '../../src/cards/NetworkUsageCard.jsx';
import PlacesCard from '../../src/cards/PlacesCard.jsx';
import ProductsCard from '../../src/cards/ProductsCard.jsx';
import PullRequestsCard from '../../src/cards/PullRequestsCard.jsx';
import RecipeCard from '../../src/cards/RecipeCard.jsx';
import TourDatesCard from '../../src/cards/TourDatesCard.jsx';
import WatchCard from '../../src/cards/WatchCard.jsx';

const sources = [{name: 'example.com', url: 'https://example.com/a'}];
const AT = '2027-01-01T20:00:00-07:00';

const CONTENT = {
    watch: {country: 'US', titles: [
        {name: 'The Bear', year: 2022, kind: 'tv', why: 'Tense.', sources, status: 'available', included: ['Hulu'], free: [], paid: ['Apple TV'], url: 'https://tmdb.example/1'},
        {name: 'Lost Film', year: null, status: 'none'}, {name: 'Other', status: 'unchecked'}]},
    products: {title: 'Vacuums', recommendation: 'Get A.', products: [
        {name: 'A', price: '$349', bestFor: 'Pets', pros: ['Quiet'], cons: ['Heavy'], specs: [{name: 'Weight', value: '3 kg'}], sources},
        {name: 'B', price: '', specs: [{name: 'Weight', value: '2 kg'}, {name: 'Colour', value: 'Red'}], sources}]},
    recipe: {title: 'Soup', servings: 4, time: '1 hour', ingredients: [{amount: 1.5, unit: 'cups', item: 'stock'}, {amount: null, unit: '', item: 'salt, to taste'}],
        steps: ['Boil.', 'Serve.'], tips: ['Rest it.'], sources},
    places: {title: 'Ramen', places: [{name: 'Takeya', area: 'West Loop', price: '$$', knownFor: 'Tonkotsu', note: '', sources}]},
    'tour-dates': {title: 'Tour', dates: [{date: '2027-06-25', city: 'Denver', venue: 'Ball Arena', note: '', sources}, {date: 'soon', city: 'X'}]},
    itinerary: {title: 'Lisbon', before: [{text: 'Book the tram.', sources}], days: [{title: '', items: [{time: 'Morning', text: 'Alfama'}]}], sources},
    'log-errors': {title: 'Errors', since: '24 hours', errors: [
        {service: 'llm-api', type: 'IOException', message: '<b>down</b>', count: 1200, previous: 40, isNew: false, lastSeen: AT, url: 'http://hyperdx.lan/x'},
        {service: 'mcp-server', type: '', message: 'new one', count: 1, previous: 0, isNew: true, lastSeen: '', url: 'javascript:alert(1)'}], truncated: true},
    'log-health': {services: [{service: 'quiet', records: 5, errors: 0, warnings: 0, lastRecord: AT}, {service: 'loud', records: 9, errors: 3, warnings: 1, lastRecord: AT}], restarts: [{at: AT, service: 'loud'}]},
    'log-timeline': {bucket: 'hour', services: ['a', 'b'], points: [{at: '2027-01-01T19:00:00-07:00', errors: 1, warnings: 2}, {at: AT, errors: 5, warnings: 0}]},
    'network-usage': {title: 'Apps used by Ada', kind: 'apps', from: '2027-01-01T00:00:00-07:00', to: AT, rows: [{name: 'google_services', detail: 'system_background', bytes: 200825602, flows: 1290}], truncated: false},
    issues: {title: 'Issues', jql: 'project = IB', first: 16, total: 21, issues: [{key: 'IB-1', url: 'https://jira.example/IB-1', summary: 'Login', status: 'To Do', assignee: '', issueType: 'Task', priority: '', updated: '2026-12-30'}]},
    'pull-requests': {title: 'Open pull requests', pullRequests: [{repository: 'octo/app', number: 12, title: 'Fix *login*', author: 'ada', state: 'open', review: 'approved', created: '2026-12-30T18:00:00Z', url: 'https://github.com/octo/app/pull/12'}], notes: ['One was not read.']},
    'code-review': {repository: 'octo/app', number: 12, title: 'Fix login', url: 'https://github.com/octo/app/pull/12', commit: '0123456', summary: 'Renews `session`.', findings: [{file: 'a.py', problem: '`x` is None', why: 'It crashes.'}], notes: []},
    jobs: {title: '2 new jobs', question: 'Equity?', jobs: [{number: 1, title: 'Data Engineer', url: 'https://acme.example/1', company: 'Acme', size: 'startup (est.)', location: 'Denver', mode: 'Hybrid', salary: '$150k', why: ['uses dbt'], updated: false},
        {number: 2, title: 'Platform Engineer', url: '', company: 'Big', size: '', location: '', mode: '', salary: '', why: [], updated: true}]},
};

describe('card content', () => {
    it('writes amounts as a cook would', () => {
        expect([0.5, 1.5, 1 / 3, 2, 0.75, 2.2, 250, 37.5].map(formatAmount)).toEqual(['½', '1½', '⅓', '2', '¾', '2.2', '250', '38']);
        expect(formatAmount(null)).toBe('');
    });

    it('writes sizes and times', () => {
        expect([0, 999, 200825602, 87853409923].map(formatBytes)).toEqual(['0 B', '999 B', '201 MB', '87.9 GB']);
        expect(formatMoment(AT)).toBe('Jan 1, 8:00 PM');
        expect(formatMoment('soon')).toBe('');
    });

    it('links only to web addresses', () => {
        expect(['javascript:alert(1)', 'data:text/html,x', '/x', null, 'https://a.example/b'].map(urlOf)).toEqual(['', '', '', '', 'https://a.example/b']);
    });
});

describe('every card', () => {
    it.each(Object.entries(CONTENT))('is drawn in a chat message: %s', (activityType, content) => {
        render(<ChatMessage message={{type: 'ASSISTANT', messageId: 'm1', text: '', activities: [{messageId: 'a1', activityType, content}]}}/>);

        expect(screen.getByTestId(`${activityType}-card`)).not.toBeNull();
    });

    it.each([
        [WatchCard, 'titles'], [ProductsCard, 'products'], [RecipeCard, 'ingredients'], [PlacesCard, 'places'], [TourDatesCard, 'dates'],
        [ItineraryCard, 'days'], [LogErrorsCard, 'errors'], [LogHealthCard, 'services'], [LogTimelineCard, 'points'], [NetworkUsageCard, 'rows'],
        [IssuesCard, 'issues'], [PullRequestsCard, 'pullRequests'], [CodeReviewCard, 'findings'], [JobsCard, 'jobs'],
    ])('is not drawn without anything it can read', (Card, list) => {
        for (const value of [undefined, 'x', [null, 'x', {}]]) {
            const {container, unmount} = render(<Card content={{[list]: value}}/>);
            expect(container.textContent).toBe('');
            unmount();
        }
    });
});

describe('WatchCard', () => {
    it('says where each title can be watched, or that it is not known', () => {
        render(<WatchCard content={CONTENT.watch}/>);
        const [bear, lost, other] = screen.getAllByRole('listitem');

        expect(within(bear).getByRole('link', {name: 'The Bear'}).getAttribute('href')).toBe('https://tmdb.example/1');
        expect(bear.textContent).toContain('Series · 2022');
        expect(bear.textContent).toContain('Included withHulu');
        expect(bear.textContent).toContain('Rent or buyApple TV');
        expect(lost.textContent).toContain('Not streaming in the US');
        expect(other.textContent).toContain("Couldn't check");
    });
});

describe('ProductsCard', () => {
    it('marks the pick and compares what more than one product has', () => {
        render(<ProductsCard content={CONTENT.products}/>);

        expect(screen.getByText('Top pick').closest('li').textContent).toContain('$349');
        expect(screen.getAllByRole('rowheader').map(({textContent}) => textContent)).toEqual(['Weight']);
        expect(screen.getAllByRole('link', {name: 'example.com'})).toHaveLength(2);
    });
});

describe('RecipeCard', () => {
    it('scales the ingredients to the servings', () => {
        render(<RecipeCard content={CONTENT.recipe}/>);
        expect(screen.getByText('1½ cups')).not.toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Fewer servings'}));
        fireEvent.click(screen.getByRole('button', {name: 'Fewer servings'}));
        expect(screen.getByText('2 servings')).not.toBeNull();
        expect(screen.getByText('¾ cup')).not.toBeNull();
        expect(screen.getByText('Times and amounts in the steps are for 4 servings.')).not.toBeNull();
    });

    it('has no servings to change when they are not known', () => {
        render(<RecipeCard content={{...CONTENT.recipe, servings: null}}/>);

        expect(screen.getByText('1½ cups')).not.toBeNull();
        expect(screen.queryByRole('button')).toBeNull();
    });
});

describe('the other web cards', () => {
    it('show a real date, and name a day without a title', () => {
        render(<><TourDatesCard content={CONTENT['tour-dates']}/><ItineraryCard content={CONTENT.itinerary}/></>);

        expect(screen.getByText('Fri, Jun 25, 2027')).not.toBeNull();
        expect(screen.getByText('1 date')).not.toBeNull();
        expect(screen.getByRole('heading', {name: 'Day 1'})).not.toBeNull();
    });
});

describe('the log cards', () => {
    it('show an error as text, with its change and a safe link', () => {
        render(<LogErrorsCard content={CONTENT['log-errors']}/>);
        const [first, second] = screen.getAllByRole('listitem');

        expect(within(first).getByText('<b>down</b>')).not.toBeNull();
        expect(screen.getByText('Last 24 hours')).not.toBeNull();
        expect(first.textContent).toContain('1,200');
        expect(within(first).getByText('Up from 40')).not.toBeNull();
        expect(within(first).getByRole('link').getAttribute('href')).toBe('http://hyperdx.lan/x');
        expect(within(second).getByText('New')).not.toBeNull();
        expect(within(second).queryByRole('link')).toBeNull();
    });

    it('put the service with the most errors first', () => {
        render(<LogHealthCard content={CONTENT['log-health']}/>);

        expect(screen.getAllByRole('rowheader').map(({textContent}) => textContent)).toEqual(['loud', 'quiet']);
    });

    it('read out the timeline with the arrow keys, and as a table', () => {
        render(<LogTimelineCard content={CONTENT['log-timeline']}/>);
        const legend = screen.getByRole('status');
        const plot = screen.getByRole('img');
        expect(legend.textContent).toBe('6 errors2 warningsIn all');

        fireEvent.keyDown(plot, {key: 'ArrowRight'});
        expect(legend.textContent).toBe('1 error2 warningsJan 1, 7:00 PM');
        fireEvent.keyDown(plot, {key: 'ArrowRight'});
        fireEvent.keyDown(plot, {key: 'ArrowRight'});
        expect(legend.textContent).toBe('5 errors0 warningsJan 1, 8:00 PM');
        fireEvent.blur(plot);
        expect(legend.textContent).toContain('In all');
        expect(within(document.querySelector('details')).getAllByText(/^Jan 1/, {ignore: false})).toHaveLength(2);
    });
});

describe('NetworkUsageCard', () => {
    it('names an app, its size and its period', () => {
        render(<NetworkUsageCard content={CONTENT['network-usage']}/>);

        expect(screen.getByText('google services')).not.toBeNull();
        expect(screen.getByText('201 MB')).not.toBeNull();
        expect(screen.getByText('system background · 1,290 flows')).not.toBeNull();
        expect(screen.getByText('Jan 1, 12:00 AM – Jan 1, 8:00 PM')).not.toBeNull();
    });
});

describe('the work cards', () => {
    it('say which part of the issues this is', () => {
        render(<IssuesCard content={CONTENT.issues}/>);

        expect(screen.getByText('16–16 of 21')).not.toBeNull();
        expect(screen.getByText('Unassigned')).not.toBeNull();
        expect(screen.getByRole('link', {name: 'IB-1'})).not.toBeNull();
    });

    it('show a title by someone else as it is, and code as code', () => {
        render(<><PullRequestsCard content={CONTENT['pull-requests']}/><CodeReviewCard content={CONTENT['code-review']}/></>);

        expect(screen.getByText('Fix *login*')).not.toBeNull();
        expect(screen.getByText('One was not read.')).not.toBeNull();
        expect(screen.getByText('x').tagName).toBe('CODE');
        expect(screen.getByText('1 finding')).not.toBeNull();
    });
});

describe('JobsCard', () => {
    it('answers a job by its number', () => {
        const onReply = vi.fn();
        render(<JobsCard content={CONTENT.jobs} onReply={onReply}/>);

        const answers = screen.getByRole('group', {name: 'Your answer to Platform Engineer'});
        fireEvent.click(within(answers).getByRole('button', {name: 'Not interested'}));
        expect(onReply).toHaveBeenCalledWith('Not interested in #2');
        expect(within(answers).getByRole('button', {name: 'Not interested'}).getAttribute('aria-pressed')).toBe('true');
    });

    it('has no buttons where a reply cannot be sent', () => {
        render(<JobsCard content={CONTENT.jobs}/>);

        expect(screen.queryByRole('button')).toBeNull();
        expect(screen.getByRole('link', {name: 'Data Engineer'})).not.toBeNull();
    });
});
