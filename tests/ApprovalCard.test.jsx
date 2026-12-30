import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import PropTypes from 'prop-types';
import ElicitationPrompt from '../src/elicitation/ElicitationPrompt.jsx';
import { openUntil } from '../src/elicitation/openUntil.js';

function approvalElicitation({ severity = 'normal', fields, editable = ['summary'] } = {}) {
    const interrupt = {
        id: 'int_1',
        kind: 'approval',
        message: 'Create this story in Jira?',
        severity,
        proposal: { type: 'jira.issue.create', fields: fields || { summary: 'Login timeout', assignee: 'Ana' } },
        proposalHash: 'sha256:abc',
        editable,
        expiresAt: '2026-12-22T15:00:00+00:00',
        origin: ['jira-stories', 'jira'],
    };

    return {
        elicitationId: 'elicit-1',
        chatId: 'chat-1',
        message: interrupt.message,
        requestedSchema: {
            type: 'object',
            properties: {
                decision: { type: 'string', oneOf: [{ const: 'approve', title: 'Approve' }, { const: 'reject', title: 'Reject' }] },
                summary: { type: 'string', title: 'Summary', default: 'Login timeout' },
            },
            required: ['decision'],
        },
        _meta: { 'solesonic/elicitation': 'jira', 'solesonic/interrupt': interrupt },
    };
}

function assignElicitation({ options, assignee = '' }) {
    const elicitation = approvalElicitation({ fields: { issue: 'IB-207', assignee: '(choose)' }, editable: ['assignee'] });
    elicitation.requestedSchema.properties = {
        decision: elicitation.requestedSchema.properties.decision,
        assignee: { type: 'string', title: 'Assignee', default: assignee, oneOf: options },
    };
    return elicitation;
}

function Harness({ elicitation, onSubmit, initialValues = { decision: '', summary: 'Login timeout' } }) {
    const [values, setValues] = useState(initialValues);
    return (
        <ElicitationPrompt
            elicitation={elicitation}
            values={values}
            onChange={(name, value) => setValues((previous) => ({ ...previous, [name]: value }))}
            onSubmit={(fields) => onSubmit(fields, values)}
            submitting={false}
        />
    );
}

Harness.propTypes = {
    elicitation: PropTypes.object.isRequired,
    onSubmit: PropTypes.func.isRequired,
    initialValues: PropTypes.object,
};

describe('ApprovalCard', () => {
    it('shows the proposal and approves it bound to the interrupt', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation()} onSubmit={onSubmit} />);

        expect(screen.getByTestId('approval-card')).toBeTruthy();
        expect(screen.getByText('Ana')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

        expect(onSubmit).toHaveBeenCalledWith({
            decision: 'approve', interruptId: 'int_1', proposalHash: 'sha256:abc', action: 'accept',
        }, expect.anything());
    });

    it('lists the titles of a feature, and issue keys with their titles when the agent sends them', () => {
        const titles = ['Epic: Shared chats', 'Story: Invite, by link', 'Story: Leave a chat'];
        const { unmount } = render(
            <Harness elicitation={approvalElicitation({ fields: { issues: titles }, editable: [] })} onSubmit={vi.fn()} />,
        );
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(titles);
        unmount();

        const issues = ['IB-1', 'IB-12', 'IB-3'];
        const summaries = ['IB-12: Roll back: automatically', 'IB-1: Deploy'];
        render(<Harness elicitation={approvalElicitation({ fields: { issues, summaries }, editable: [] })} onSubmit={vi.fn()} />);
        expect(screen.getAllByRole('listitem').map((item) => [...item.children].map((part) => part.textContent)))
            .toEqual([['IB-1', 'Deploy'], ['IB-12', 'Roll back: automatically'], ['IB-3']]);
        expect(screen.queryByText('Summaries')).toBeNull();
    });

    it('rejects as an accepted answer, so the agent hears it', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation()} onSubmit={onSubmit} />);

        fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ decision: 'reject', action: 'accept' }), expect.anything());
    });

    it('edits a text field in place before approving', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation()} onSubmit={onSubmit} />);

        expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
        fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Session timeout warning' } });
        fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({ decision: 'approve' }), expect.objectContaining({ summary: 'Session timeout warning' }));
    });

    it('requires an assignee and submits the first person when picked', () => {
        const onSubmit = vi.fn();
        const options = [{ const: 'acc-1', title: 'Isaac One' }, { const: 'acc-2', title: 'Isaac Two' }];
        render(<Harness elicitation={assignElicitation({ options })} onSubmit={onSubmit}
                        initialValues={{ decision: '', assignee: '' }} />);

        expect(screen.getByRole('button', { name: 'Reject' }).disabled).toBe(false);
        expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();

        const dropdown = screen.getByLabelText('Assignee');
        const approve = screen.getByRole('button', { name: 'Approve' });
        expect(dropdown.selectedOptions[0].textContent).toBe('Choose a person');
        expect(approve.disabled).toBe(true);

        fireEvent.change(dropdown, { target: { value: 'acc-1' } });
        expect(approve.disabled).toBe(false);
        fireEvent.click(approve);

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({ decision: 'approve' }), expect.objectContaining({ assignee: 'acc-1' }));
    });

    it('accepts Unassigned when the agent offers it', () => {
        const options = [{ const: '', title: 'Unassigned' }, { const: 'acc-1', title: 'Isaac One' }];
        render(<Harness elicitation={assignElicitation({ options })} onSubmit={vi.fn()}
                        initialValues={{ decision: '', assignee: '' }} />);

        expect(screen.getByRole('button', { name: 'Approve' }).disabled).toBe(false);
        expect(screen.getByLabelText('Assignee').selectedOptions[0].textContent).toBe('Unassigned');
        expect(screen.queryByText('Choose a person')).toBeNull();
    });

    it.each([
        ['one issue', { issue: 'PROJ-42', summary: 'Old' }],
        ['several issues', { issues: ['PROJ-1', 'PROJ-2'] }],
    ])('approves a destructive change to %s with one click and nothing to type', (_name, fields) => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation({ severity: 'destructive', fields, editable: [] })}
                        onSubmit={onSubmit} />);

        expect(screen.queryByRole('textbox')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ decision: 'approve' }), expect.anything());
    });

    it('leaves out what the proposal has no value for', () => {
        const fields = { project: 'IB', priority: null, labels: [], parent: '' };
        render(<Harness elicitation={approvalElicitation({ fields, editable: [] })} onSubmit={vi.fn()} />);

        expect(screen.getAllByRole('term').map((term) => term.textContent)).toEqual(['Project']);
    });

    it('names the buttons after a delete and says that it is final', () => {
        const onSubmit = vi.fn();
        const elicitation = approvalElicitation({ severity: 'destructive', fields: { issue: 'IB-42', summary: 'Old' }, editable: [] });
        elicitation._meta['solesonic/interrupt'].proposal.type = 'jira.issue.delete';
        elicitation._meta['solesonic/interrupt'].message = 'Permanently delete IB-42?';
        render(<Harness elicitation={elicitation} onSubmit={onSubmit} />);

        expect(screen.getByText("Jira can't bring a deleted issue back.")).toBeTruthy();
        expect(screen.queryByText('IB-42')).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: 'Keep it' }));
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

        expect(onSubmit.mock.calls.map(([fields]) => fields.decision)).toEqual(['reject', 'approve']);
    });

    it.each([
        ['github.pull_request.create', 'Create PR', 'Cancel', null],
        ['github.pull_request.approve', 'Approve PR', 'Cancel', null],
        ['github.pull_request.comment', 'Post comment', 'Cancel', null],
        ['github.pull_request.merge', 'Merge', 'Cancel', "A merge can't be undone from here."],
        ['github.branch.create', 'Create', 'Cancel', null],
        ['github.tag.create', 'Create', 'Cancel', null],
        ['github.release.create', 'Publish', 'Cancel', null],
        ['github.branch.delete', 'Delete', 'Keep it', "Izzy-bot can't bring it back."],
        ['github.tag.delete', 'Delete', 'Keep it', "Izzy-bot can't bring it back."],
        ['github.release.delete', 'Delete', 'Keep it', "Izzy-bot can't bring it back."],
    ])('names the buttons of a %s card', (type, approve, reject, warning) => {
        const onSubmit = vi.fn();
        const elicitation = approvalElicitation({ fields: { repository: 'octo/app' }, editable: [] });
        elicitation._meta['solesonic/interrupt'].proposal.type = type;
        render(<Harness elicitation={elicitation} onSubmit={onSubmit} />);

        expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([reject, approve]);
        expect(document.querySelector('.approval-card-warning')?.textContent ?? null).toBe(warning);
        fireEvent.click(screen.getByRole('button', { name: reject }));
        fireEvent.click(screen.getByRole('button', { name: approve }));

        expect(onSubmit.mock.calls.map(([fields]) => fields.decision)).toEqual(['reject', 'approve']);
    });

    it('merges only once a method is chosen', () => {
        const elicitation = approvalElicitation({ fields: { repository: 'octo/app', method: '(choose)' }, editable: ['method'] });
        elicitation._meta['solesonic/interrupt'].proposal.type = 'github.pull_request.merge';
        elicitation.requestedSchema.properties = {
            decision: elicitation.requestedSchema.properties.decision,
            method: { type: 'string', title: 'Method', default: '', oneOf: [
                { const: 'merge', title: 'Merge commit' }, { const: 'squash', title: 'Squash' }, { const: 'rebase', title: 'Rebase' },
            ] },
        };
        render(<Harness elicitation={elicitation} onSubmit={vi.fn()} initialValues={{ decision: '', method: '' }} />);

        const merge = screen.getByRole('button', { name: 'Merge' });
        expect(merge.disabled).toBe(true);
        fireEvent.change(screen.getByLabelText('Method'), { target: { value: 'squash' } });
        expect(merge.disabled).toBe(false);
    });

    it('says until when it is open relative to today', () => {
        const now = new Date(2026, 11, 31, 22, 0);

        expect(openUntil(new Date(2026, 11, 31, 23, 5).toISOString(), now)).toMatch(/^Open until today, 11:05/);
        expect(openUntil(new Date(2027, 0, 1, 13, 12).toISOString(), now)).toMatch(/^Open until tomorrow, /);
        expect(openUntil(new Date(2027, 0, 3, 13, 12).toISOString(), now)).toMatch(/^Open until \D+ \d+, /);
        expect(openUntil('nonsense', now)).toBeNull();
        expect(openUntil(undefined, now)).toBeNull();
    });

    it('leaves an ordinary form to the form renderer', () => {
        const elicitation = { ...approvalElicitation(), _meta: { 'solesonic/elicitation': 'jobs' } };
        render(<Harness elicitation={elicitation} onSubmit={vi.fn()} />);

        expect(screen.queryByTestId('approval-card')).toBeNull();
    });
});


describe('ChoiceCard', () => {
    function choiceElicitation() {
        const interrupt = {
            id: 'int_9',
            kind: 'choice',
            message: 'Show more issues? (6 more)',
            options: { choice: [
                { value: 'next', label: 'Show the next page' },
                { value: 'all', label: 'Show all' },
                { value: 'done', label: "That's enough" },
            ] },
            expiresAt: '2026-12-22T15:00:00+00:00',
            origin: ['jira-query', 'jira'],
        };
        return {
            elicitationId: 'elicit-9',
            chatId: 'chat-1',
            message: interrupt.message,
            requestedSchema: { type: 'object', required: ['choice'], properties: { choice: { type: 'string', oneOf: [] } } },
            _meta: { 'solesonic/elicitation': 'jira', 'solesonic/interrupt': interrupt },
        };
    }

    it('offers each option and answers with the one picked, bound to the interrupt', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={choiceElicitation()} onSubmit={onSubmit} />);

        expect(screen.getByTestId('choice-card')).toBeTruthy();
        expect(screen.getByText('Show more issues? (6 more)')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', { name: 'Show all' }));

        expect(onSubmit).toHaveBeenCalledWith({ choice: 'all', interruptId: 'int_9', action: 'accept' }, expect.anything());
    });
});
