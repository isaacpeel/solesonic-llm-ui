import { useId } from 'react';
import PropTypes from 'prop-types';
import elicitationService from '../service/ElicitationService.js';
import { interruptOf } from './interrupts.js';
import { openUntil } from './openUntil.js';

const FIELD_LABELS = {
    issueType: 'Type',
    startDate: 'Start',
    endDate: 'End',
    firstRun: 'First run',
};

function fieldLabel(name) {
    if (FIELD_LABELS[name]) {
        return FIELD_LABELS[name];
    }

    const spaced = name.replace(/([a-z])([A-Z])/g, '$1 $2');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

const GITHUB_DELETE = {
    approve: 'Delete',
    reject: 'Keep it',
    warning: "Izzy-bot can't bring it back.",
};

const ACTIONS = {
    'jira.issue.delete': {
        approve: 'Delete',
        reject: 'Keep it',
        warning: "Jira can't bring a deleted issue back.",
    },
    'jira.issue.detach': {
        approve: 'Remove',
        reject: 'Keep it',
        warning: "Jira can't bring a removed file back.",
    },
    'github.pull_request.create': { approve: 'Create PR', reject: 'Cancel' },
    'github.pull_request.approve': { approve: 'Approve PR', reject: 'Cancel' },
    'github.pull_request.comment': { approve: 'Post comment', reject: 'Cancel' },
    'github.pull_request.merge': {
        approve: 'Merge',
        reject: 'Cancel',
        warning: "A merge can't be undone from here.",
    },
    'github.branch.create': { approve: 'Create', reject: 'Cancel' },
    'github.tag.create': { approve: 'Create', reject: 'Cancel' },
    'github.release.create': { approve: 'Publish', reject: 'Cancel' },
    'github.branch.delete': GITHUB_DELETE,
    'github.tag.delete': GITHUB_DELETE,
    'github.release.delete': GITHUB_DELETE,
    'google.event.create': { approve: 'Approve', reject: 'Cancel' },
    'google.event.update': { approve: 'Approve', reject: 'Cancel' },
    'google.event.delete': { approve: 'Delete', reject: 'Keep it' },
    'google.task.create': { approve: 'Approve', reject: 'Cancel' },
    'google.task.update': { approve: 'Approve', reject: 'Cancel' },
    'google.task.delete': { approve: 'Delete', reject: 'Keep it' },
};

const DEFAULT_ACTIONS = { approve: 'Approve', reject: 'Reject' };
const ISSUE_FIELDS = ['issue', 'issues', 'summaries'];
const LONGEST_FACT = 60;

function isEmpty(value) {
    return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0);
}

function displayValue(value) {
    return Array.isArray(value) ? value.join(', ') : `${value}`;
}

function isLong(value) {
    const text = displayValue(value);
    return text.length > LONGEST_FACT || text.includes('\n');
}

function issueRows(fields) {
    const issues = [fields.issues ?? fields.issue ?? []].flat();
    const summaries = [fields.summaries ?? []].flat();

    return issues.map((issue) => {
        const prefix = `${issue}: `;
        const summary = summaries.find((entry) => entry.startsWith(prefix));
        const isKey = !/\s/.test(issue);

        return { issue, isKey, title: summary?.slice(prefix.length) };
    });
}

function IssueList({ rows }) {
    return (
        <ul className="approval-card-issues">
            {rows.map(({ issue, isKey, title }, index) => (
                <li key={`${index}-${issue}`} className={title ? 'approval-card-issue' : undefined}>
                    <span className={isKey ? 'approval-card-issue-key' : undefined}>{issue}</span>
                    {title && <span>{title}</span>}
                </li>
            ))}
        </ul>
    );
}

function awaitsSelection(propertyDef, value) {
    const options = elicitationService.getEnumOptions(propertyDef);
    return Boolean(options) && !options.some((option) => option.value === (value ?? ''));
}

function EditableControl({ id, name, propertyDef, value, onChange, disabled }) {
    const options = elicitationService.getEnumOptions(propertyDef);
    const controlClassName = 'approval-card-input';

    if (options) {
        return (
            <select
                className={`${controlClassName} approval-card-select`}
                id={id}
                value={awaitsSelection(propertyDef, value) ? '' : value ?? ''}
                onChange={(event) => onChange(name, event.target.value)}
                disabled={disabled}
            >
                {awaitsSelection(propertyDef, value) && (
                    <option value="" disabled>{name === 'assignee' ? 'Choose a person' : 'Choose one'}</option>
                )}
                {options.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                ))}
            </select>
        );
    }

    if (propertyDef?.format === 'textarea') {
        return (
            <textarea
                className={`${controlClassName} approval-card-textarea`}
                id={id}
                value={value ?? ''}
                maxLength={propertyDef?.maxLength ?? undefined}
                onChange={(event) => onChange(name, event.target.value)}
                disabled={disabled}
            />
        );
    }

    return (
        <input
            type="text"
            className={controlClassName}
            id={id}
            value={value ?? ''}
            maxLength={propertyDef?.maxLength ?? undefined}
            onChange={(event) => onChange(name, event.target.value)}
            disabled={disabled}
        />
    );
}

function ApprovalCard({ elicitation, values, onChange, onSubmit, submitting }) {
    const idPrefix = useId();
    const interrupt = interruptOf(elicitation);

    if (!interrupt) {
        return null;
    }

    const schemaProperties = elicitation.requestedSchema?.properties || {};
    const editable = (interrupt.editable || []).filter((name) => schemaProperties[name]);
    const destructive = interrupt.severity === 'destructive';
    const actions = ACTIONS[interrupt.proposal.type] ?? DEFAULT_ACTIONS;
    const selectionMissing = editable.some((name) => awaitsSelection(schemaProperties[name], values[name]));
    const fields = interrupt.proposal.fields || {};
    const details = Object.entries(fields).filter(([name, value]) => (
        !editable.includes(name) && !ISSUE_FIELDS.includes(name) && !isEmpty(value)
    ));
    const facts = details.filter(([, value]) => !isLong(value));
    const passages = details.filter(([, value]) => isLong(value));
    const title = interrupt.message || elicitation.message || '';
    const issues = issueRows(fields).filter((row) => row.title || !title.includes(row.issue));
    const openUntilText = openUntil(interrupt.expiresAt);

    const answer = (decision) => onSubmit({
        decision,
        interruptId: interrupt.id,
        proposalHash: interrupt.proposalHash,
        action: 'accept',
    });

    return (
        <section className={`elicitation-container approval-card ${destructive ? 'approval-card-destructive' : ''}`}
                 aria-labelledby={`${idPrefix}-title`} data-testid="approval-card">
            <h2 id={`${idPrefix}-title`} className="approval-card-title">{title}</h2>

            {editable.map((name) => (
                <div key={name}>
                    <label htmlFor={`${idPrefix}-${name}`} className="approval-card-label">{fieldLabel(name)}</label>
                    <EditableControl
                        id={`${idPrefix}-${name}`}
                        name={name}
                        propertyDef={schemaProperties[name]}
                        value={values[name]}
                        onChange={onChange}
                        disabled={submitting}
                    />
                </div>
            ))}

            {facts.length > 0 && (
                <dl className="approval-card-facts">
                    {facts.map(([name, value]) => (
                        <div key={name}>
                            <dt className="approval-card-label">{fieldLabel(name)}</dt>
                            <dd>{displayValue(value)}</dd>
                        </div>
                    ))}
                </dl>
            )}

            {passages.map(([name, value]) => (
                <div key={name}>
                    <div className="approval-card-label">{fieldLabel(name)}</div>
                    <div className="approval-card-passage">{displayValue(value)}</div>
                </div>
            ))}

            {issues.length > 0 && (
                <div>
                    <div className="approval-card-label">{issues.length > 1 ? 'Issues' : 'Issue'}</div>
                    <IssueList rows={issues}/>
                </div>
            )}

            {actions.warning && <p className="approval-card-warning">{actions.warning}</p>}

            <div className="approval-card-footer">
                <span className="approval-card-expiry">{openUntilText}</span>
                <div className="approval-card-actions">
                    <button type="button" className="approval-card-button" onClick={() => answer('reject')}
                            disabled={submitting}>
                        {actions.reject}
                    </button>
                    <button
                        type="button"
                        className={`approval-card-button ${destructive ? 'approval-card-button-destructive' : 'approval-card-button-primary'}`}
                        onClick={() => answer('approve')}
                        disabled={submitting || selectionMissing}
                    >
                        {actions.approve}
                    </button>
                </div>
            </div>
        </section>
    );
}

const propertyDefShape = PropTypes.shape({
    title: PropTypes.string,
    format: PropTypes.string,
    maxLength: PropTypes.number,
});

IssueList.propTypes = {
    rows: PropTypes.arrayOf(PropTypes.shape({
        issue: PropTypes.string.isRequired,
        isKey: PropTypes.bool.isRequired,
        title: PropTypes.string,
    })).isRequired,
};

EditableControl.propTypes = {
    id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    propertyDef: propertyDefShape,
    value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    onChange: PropTypes.func.isRequired,
    disabled: PropTypes.bool,
};

ApprovalCard.propTypes = {
    elicitation: PropTypes.shape({
        message: PropTypes.string,
        requestedSchema: PropTypes.shape({
            properties: PropTypes.objectOf(propertyDefShape),
        }),
        _meta: PropTypes.object,
    }).isRequired,
    values: PropTypes.object.isRequired,
    onChange: PropTypes.func.isRequired,
    onSubmit: PropTypes.func.isRequired,
    submitting: PropTypes.bool,
};

export default ApprovalCard;
