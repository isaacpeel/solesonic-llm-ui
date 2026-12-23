import { useState } from 'react';
import PropTypes from 'prop-types';
import elicitationService from '../service/ElicitationService.js';
import { confirmationWord, interruptOf } from './interrupts.js';

const FIELD_LABELS = {
    issueType: 'Type',
    startDate: 'Start',
    endDate: 'End',
};

function fieldLabel(name) {
    if (FIELD_LABELS[name]) {
        return FIELD_LABELS[name];
    }

    const spaced = name.replace(/([a-z])([A-Z])/g, '$1 $2');
    return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function displayValue(value) {
    if (value === null || value === undefined || value === '') {
        return '—';
    }

    if (Array.isArray(value)) {
        return value.length ? value.join(', ') : '—';
    }

    return `${value}`;
}

/* Titles have commas and spaces of their own, so a feature's issues read as a list; issue keys stay on one line. */
function ProposalValue({ name, value }) {
    if (name === 'issues' && Array.isArray(value) && value.some((entry) => /\s/.test(entry))) {
        return (
            <ul className="approval-card-list">
                {value.map((entry, index) => <li key={`${index}-${entry}`}>{entry}</li>)}
            </ul>
        );
    }

    return displayValue(value);
}

function awaitsSelection(propertyDef, value) {
    const options = elicitationService.getEnumOptions(propertyDef);
    return Boolean(options) && !options.some((option) => option.value === (value ?? ''));
}

function EditableControl({ name, propertyDef, value, onChange, disabled }) {
    const options = elicitationService.getEnumOptions(propertyDef);
    const controlClassName = 'approval-card-input';

    if (options) {
        return (
            <select
                className={controlClassName}
                aria-label={propertyDef?.title || fieldLabel(name)}
                value={awaitsSelection(propertyDef, value) ? '' : value ?? ''}
                onChange={(event) => onChange(name, event.target.value)}
                disabled={disabled}
            >
                {awaitsSelection(propertyDef, value) && (
                    <option value="" disabled>Select an option…</option>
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
                aria-label={propertyDef?.title || fieldLabel(name)}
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
            aria-label={propertyDef?.title || fieldLabel(name)}
            value={value ?? ''}
            maxLength={propertyDef?.maxLength ?? undefined}
            onChange={(event) => onChange(name, event.target.value)}
            disabled={disabled}
        />
    );
}

function ApprovalCard({ elicitation, values, onChange, onSubmit, submitting }) {
    const [editing, setEditing] = useState(false);
    const [confirmation, setConfirmation] = useState('');
    const interrupt = interruptOf(elicitation);

    if (!interrupt) {
        return null;
    }

    const schemaProperties = elicitation.requestedSchema?.properties || {};
    const editable = (interrupt.editable || []).filter((name) => schemaProperties[name]);
    const destructive = interrupt.severity === 'destructive';
    const requiredWord = confirmationWord(interrupt);
    const confirmed = !destructive || confirmation.trim().toUpperCase() === requiredWord.toUpperCase();
    const selectionMissing = editable.some((name) => awaitsSelection(schemaProperties[name], values[name]));
    const fields = interrupt.proposal.fields || {};
    const expiresAt = interrupt.expiresAt ? new Date(interrupt.expiresAt) : null;

    const answer = (decision) => onSubmit({
        decision,
        interruptId: interrupt.id,
        proposalHash: interrupt.proposalHash,
        action: 'accept',
    });

    return (
        <div className={`elicitation-container approval-card ${destructive ? 'approval-card-destructive' : ''}`}
             data-testid="approval-card">
            <div className="elicitation-container-title">{interrupt.message || elicitation.message}</div>

            <dl className="approval-card-fields">
                {Object.entries(fields).map(([name, value]) => (
                    <div key={name} className="approval-card-field">
                        <dt>{fieldLabel(name)}</dt>
                        <dd>
                            {editing && editable.includes(name) ? (
                                <EditableControl
                                    name={name}
                                    propertyDef={schemaProperties[name]}
                                    value={values[name]}
                                    onChange={onChange}
                                    disabled={submitting}
                                />
                            ) : (
                                <div className="approval-card-value">
                                    {editable.includes(name) && values[name] !== undefined && values[name] !== ''
                                        && !elicitationService.getEnumOptions(schemaProperties[name])
                                        ? values[name]
                                        : <ProposalValue name={name} value={value} />}
                                </div>
                            )}
                        </dd>
                    </div>
                ))}
            </dl>

            {destructive && (
                <label className="approval-card-confirm">
                    <span>This can&apos;t be undone. Type <strong>{requiredWord}</strong> to approve.</span>
                    <input
                        type="text"
                        className="approval-card-input"
                        value={confirmation}
                        onChange={(event) => setConfirmation(event.target.value)}
                        disabled={submitting}
                    />
                </label>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                    type="button"
                    className="elicitation-button-primary"
                    onClick={() => answer('approve')}
                    disabled={submitting || !confirmed || selectionMissing}
                >
                    {editing ? 'Approve with changes' : 'Approve'}
                </button>
                {editable.length > 0 && !editing && (
                    <button type="button" className="elicitation-button-secondary" onClick={() => setEditing(true)}
                            disabled={submitting}>
                        Edit
                    </button>
                )}
                <button type="button" className="elicitation-button-secondary" onClick={() => answer('reject')}
                        disabled={submitting}>
                    Reject
                </button>
                {expiresAt && !Number.isNaN(expiresAt.getTime()) && (
                    <span className="text-xs text-slate-400">Open until {expiresAt.toLocaleString()}</span>
                )}
            </div>
        </div>
    );
}

const propertyDefShape = PropTypes.shape({
    title: PropTypes.string,
    format: PropTypes.string,
    maxLength: PropTypes.number,
});

ProposalValue.propTypes = {
    name: PropTypes.string.isRequired,
    value: PropTypes.any,
};

EditableControl.propTypes = {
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
