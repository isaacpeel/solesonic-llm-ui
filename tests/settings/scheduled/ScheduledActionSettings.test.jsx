import {render, screen, waitFor, fireEvent, within} from '@testing-library/react';
import {describe, it, vi, expect, beforeEach} from 'vitest';
import {MemoryRouter} from 'react-router';

vi.mock('../../../src/service/ScheduledActionService.js', async (importOriginal) => ({
    ...(await importOriginal()),
    default: {getActions: vi.fn(), updateAction: vi.fn(), deleteAction: vi.fn()},
}));

vi.mock('react-toastify', () => ({toast: Object.assign(vi.fn(), {error: vi.fn()})}));

import ScheduledActionSettings from '../../../src/settings/scheduled/ScheduledActionSettings.jsx';
import scheduledActionService from '../../../src/service/ScheduledActionService.js';
import {toast} from 'react-toastify';

const action = {
    id: 'action-1',
    kind: 'PROMPT',
    title: 'Morning email',
    instructions: 'Summarize my unread email',
    startsAt: '2027-01-15T07:00:00',
    repeats: 'WEEKDAYS',
    status: 'ACTIVE',
    nextRunAt: '2027-01-18T12:00:00Z',
    lastRunAt: '2027-01-15T12:00:00Z',
    lastChatId: 'chat-1',
};

const renderSettings = () => render(<MemoryRouter><ScheduledActionSettings/></MemoryRouter>);

describe('ScheduledActionSettings', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        scheduledActionService.getActions.mockResolvedValue([action]);
        scheduledActionService.updateAction.mockImplementation(async (_, changes) => ({...action, ...changes}));
    });

    it('shows each action and links to the chat it last made', async () => {
        renderSettings();

        expect(await screen.findByText('Morning email')).not.toBeNull();
        expect(screen.getByText('Every weekday')).not.toBeNull();
        expect(screen.getByRole('link', {name: /^Last:/}).getAttribute('href')).toBe('/chat/chat-1');
    });

    it('says how to schedule something when there is nothing', async () => {
        scheduledActionService.getActions.mockResolvedValue([]);
        renderSettings();

        expect(await screen.findByText(/Remind me to call the dentist/)).not.toBeNull();
    });

    it('offers a retry when loading fails', async () => {
        scheduledActionService.getActions.mockRejectedValueOnce(new Error('down'));
        renderSettings();

        fireEvent.click(await screen.findByRole('button', {name: 'Retry'}));

        expect(await screen.findByText('Morning email')).not.toBeNull();
    });

    it('pauses', async () => {
        renderSettings();
        fireEvent.click(await screen.findByRole('button', {name: 'Pause'}));

        expect(await screen.findByRole('button', {name: 'Resume'})).not.toBeNull();
        expect(scheduledActionService.updateAction).toHaveBeenCalledWith('action-1', {status: 'PAUSED'});
    });

    it('sends the time only when it was changed', async () => {
        renderSettings();
        fireEvent.click(await screen.findByRole('button', {name: 'Edit'}));
        fireEvent.change(screen.getByLabelText('Name'), {target: {value: 'Email'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        await waitFor(() => expect(scheduledActionService.updateAction).toHaveBeenCalledWith('action-1',
            {title: 'Email', instructions: 'Summarize my unread email'}));

        fireEvent.click(await screen.findByRole('button', {name: 'Edit'}));
        fireEvent.change(screen.getByLabelText('Starts'), {target: {value: '2027-01-20T08:30'}});
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        await waitFor(() => expect(scheduledActionService.updateAction).toHaveBeenLastCalledWith('action-1',
            expect.objectContaining({startsAt: '2027-01-20T08:30', repeats: 'WEEKDAYS'})));
    });

    it('keeps the form open when the server refuses the change', async () => {
        scheduledActionService.updateAction.mockRejectedValue({status: 400});
        renderSettings();
        fireEvent.click(await screen.findByRole('button', {name: 'Edit'}));
        fireEvent.click(screen.getByRole('button', {name: 'Save'}));

        expect((await screen.findByRole('alert')).textContent).toContain('must be in the future');
    });

    it('deletes after one click in the dialog', async () => {
        renderSettings();
        fireEvent.click(await screen.findByRole('button', {name: 'Delete'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Delete'}));

        await waitFor(() => expect(screen.queryByText('Morning email')).toBeNull());
        expect(scheduledActionService.deleteAction).toHaveBeenCalledWith('action-1');
        expect(toast).toHaveBeenCalledWith('Deleted Morning email.');
    });
});
