import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import PropTypes from 'prop-types';
import ElicitationPrompt from '../src/elicitation/ElicitationPrompt.jsx';
import { confirmationWord } from '../src/elicitation/interrupts.js';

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

    it('lists the titles of a feature, and keeps issue keys on one line', () => {
        const titles = ['Epic: Shared chats', 'Story: Invite, by link', 'Story: Leave a chat'];
        const { unmount } = render(
            <Harness elicitation={approvalElicitation({ fields: { issues: titles }, editable: [] })} onSubmit={vi.fn()} />,
        );
        expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(titles);
        unmount();

        render(<Harness elicitation={approvalElicitation({ fields: { issues: ['IB-1', 'IB-2'] }, editable: [] })} onSubmit={vi.fn()} />);
        expect(screen.getByText('IB-1, IB-2')).toBeTruthy();
    });

    it('rejects as an accepted answer, so the agent hears it', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation()} onSubmit={onSubmit} />);

        fireEvent.click(screen.getByRole('button', { name: 'Reject' }));

        expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ decision: 'reject', action: 'accept' }), expect.anything());
    });

    it('edits an editable field before approving', () => {
        const onSubmit = vi.fn();
        render(<Harness elicitation={approvalElicitation()} onSubmit={onSubmit} />);

        fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
        fireEvent.change(screen.getByLabelText('Summary'), { target: { value: 'Session timeout warning' } });

        expect(screen.getByRole('button', { name: 'Approve with changes' })).toBeTruthy();
    });

    it('requires an assignee and submits the first person when picked', () => {
        const onSubmit = vi.fn();
        const options = [{ const: 'acc-1', title: 'Isaac One' }, { const: 'acc-2', title: 'Isaac Two' }];
        render(<Harness elicitation={assignElicitation({ options })} onSubmit={onSubmit}
                        initialValues={{ decision: '', assignee: '' }} />);

        expect(screen.getByRole('button', { name: 'Approve' }).disabled).toBe(true);
        expect(screen.getByRole('button', { name: 'Reject' }).disabled).toBe(false);
        fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

        const dropdown = screen.getByLabelText('Assignee');
        const approve = screen.getByRole('button', { name: 'Approve with changes' });
        expect(dropdown.selectedOptions[0].textContent).toBe('Select an option…');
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
        fireEvent.click(screen.getByRole('button', { name: 'Edit' }));
        expect(screen.getByLabelText('Assignee').selectedOptions[0].textContent).toBe('Unassigned');
        expect(screen.queryByText('Select an option…')).toBeNull();
    });

    it('needs the issue key typed before a destructive approval', () => {
        const onSubmit = vi.fn();
        const elicitation = approvalElicitation({ severity: 'destructive', fields: { issue: 'PROJ-42', summary: 'Old' }, editable: [] });
        render(<Harness elicitation={elicitation} onSubmit={onSubmit} />);

        const approve = screen.getByRole('button', { name: 'Approve' });
        expect(approve.disabled).toBe(true);
        expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();

        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'proj-42' } });
        expect(approve.disabled).toBe(false);
    });

    it('confirms with CONFIRM when the proposal names no issue', () => {
        expect(confirmationWord({ proposal: { fields: { sprint: 'Sprint 14' } } })).toBe('CONFIRM');
        expect(confirmationWord({ proposal: { fields: { issues: ['PROJ-1', 'PROJ-2'] } } })).toBe('CONFIRM');
        expect(confirmationWord({ proposal: { fields: { issues: ['PROJ-7'] } } })).toBe('PROJ-7');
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
