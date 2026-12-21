import "./ElicitationPrompt.css";
import elicitationService, {isDismissibleElicitation} from '../service/ElicitationService.js';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import ApprovalCard from './ApprovalCard.jsx';
import ChoiceCard from './ChoiceCard.jsx';
import { choiceInterruptOf, interruptOf } from './interrupts.js';

const SpinnerLabel = () => (
    <div className="inline-flex items-center text-xs text-slate-400">
        <svg className="mr-2 h-4 w-4 animate-spin text-slate-300" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
        </svg>
        Waiting for assistant...
    </div>
);

const { getEnumOptions, getMultiEnumOptions } = elicitationService;

const PRIMARY_ACTION_KEYWORDS = new Set(['ACCEPT', 'CONFIRM', 'YES', 'OK', 'APPROVE']);

const FOCUSABLE_CONTROL_SELECTOR = 'button:not(:disabled), input:not(:disabled)';

const DROPDOWN_PANEL_GAP = 4;
const DROPDOWN_PANEL_MAX_HEIGHT = 224;
const DROPDOWN_VIEWPORT_MARGIN = 8;

function isBlank(fieldValue) {
    if (fieldValue === undefined || fieldValue === null) {
        return true;
    }

    if (typeof fieldValue === 'string') {
        return fieldValue.trim().length === 0;
    }

    if (typeof fieldValue === 'number') {
        return Number.isNaN(fieldValue);
    }

    if (Array.isArray(fieldValue)) {
        return fieldValue.length === 0;
    }

    return false;
}

function rendersTextInput(propertyDef) {
    if (getEnumOptions(propertyDef)) {
        return false;
    }

    return !(propertyDef?.type === 'array' && getMultiEnumOptions(propertyDef));
}

const Dropdown = ({ options, value, onChange, disabled }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [panelPosition, setPanelPosition] = useState(null);
    const containerRef = useRef(null);
    const panelRef = useRef(null);
    const triggerId = useId();

    /*
     * Measured from the trigger and portalled to `document.body` (position: fixed) rather than
     * positioned absolute in place — the chat message list this renders inside is a scroll
     * container, and an absolutely-positioned panel that pokes past its box still grows that
     * container's scrollHeight even though it's fully inside the viewport, which shows an
     * unwanted scrollbar. Same pattern as ChatDropActionMenu.jsx.
     */
    useLayoutEffect(() => {
        if (!isOpen || !containerRef.current) {
            return;
        }

        const triggerRect = containerRef.current.getBoundingClientRect();
        const viewportHeight = window.innerHeight;
        const spaceBelow = viewportHeight - triggerRect.bottom - DROPDOWN_PANEL_GAP - DROPDOWN_VIEWPORT_MARGIN;
        const spaceAbove = triggerRect.top - DROPDOWN_PANEL_GAP - DROPDOWN_VIEWPORT_MARGIN;
        const opensUpward = spaceBelow < DROPDOWN_PANEL_MAX_HEIGHT && spaceAbove > spaceBelow;
        const verticalPlacement = opensUpward
            ? { bottom: viewportHeight - triggerRect.top + DROPDOWN_PANEL_GAP }
            : { top: triggerRect.bottom + DROPDOWN_PANEL_GAP };

        setPanelPosition({
            ...verticalPlacement,
            left: triggerRect.left,
            width: triggerRect.width,
            maxHeight: Math.max(0, Math.min(DROPDOWN_PANEL_MAX_HEIGHT, opensUpward ? spaceAbove : spaceBelow)),
        });
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        const handleOutsideClick = (event) => {
            if (containerRef.current?.contains(event.target) || panelRef.current?.contains(event.target)) {
                return;
            }

            setIsOpen(false);
        };

        const handleEscapeKey = (event) => {
            if (event.key === 'Escape') {
                setIsOpen(false);
            }
        };

        const closeOnScroll = (event) => {
            if (panelRef.current?.contains(event.target)) {
                return;
            }

            setIsOpen(false);
        };

        const closeOnResize = () => setIsOpen(false);

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('keydown', handleEscapeKey);
        document.addEventListener('scroll', closeOnScroll, true);
        window.addEventListener('resize', closeOnResize);

        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('keydown', handleEscapeKey);
            document.removeEventListener('scroll', closeOnScroll, true);
            window.removeEventListener('resize', closeOnResize);
        };
    }, [isOpen]);

    const selectedOption = options.find((option) => option.value === value);

    return (
        <div className="elicitation-dropdown" ref={containerRef}>
            <button
                id={triggerId}
                type="button"
                className="elicitation-dropdown-trigger"
                disabled={disabled}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                onClick={() => setIsOpen((previousIsOpen) => !previousIsOpen)}
            >
                <span className={selectedOption ? '' : 'elicitation-dropdown-placeholder'}>
                    {selectedOption ? selectedOption.label : 'Select an option…'}
                </span>
                <svg
                    className={`elicitation-dropdown-chevron ${isOpen ? 'elicitation-dropdown-chevron-open' : ''}`}
                    xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none"
                >
                    <path d="M5 7.5L10 12.5L15 7.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>

            {isOpen && panelPosition && createPortal(
                <ul
                    ref={panelRef}
                    className="elicitation-dropdown-panel"
                    role="listbox"
                    aria-labelledby={triggerId}
                    style={{
                        top: panelPosition.top === undefined ? undefined : `${panelPosition.top}px`,
                        bottom: panelPosition.bottom === undefined ? undefined : `${panelPosition.bottom}px`,
                        left: `${panelPosition.left}px`,
                        width: `${panelPosition.width}px`,
                        maxHeight: `${panelPosition.maxHeight}px`,
                    }}
                >
                    {options.map((option) => {
                        const isSelected = option.value === value;
                        return (
                            <li
                                key={option.value}
                                role="option"
                                aria-selected={isSelected}
                                className={`elicitation-dropdown-option ${isSelected ? 'elicitation-dropdown-option-selected' : ''}`}
                                onClick={() => {
                                    onChange(option.value);
                                    setIsOpen(false);
                                }}
                            >
                                <span>{option.label}</span>
                                {isSelected && (
                                    <svg className="elicitation-dropdown-check" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none">
                                        <path d="M4 10.5L8 14.5L16 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                )}
                            </li>
                        );
                    })}
                </ul>,
                document.body
            )}
        </div>
    );
};

function ElicitationPrompt({ elicitation, values, onChange, onSubmit, submitting }) {
    const containerRef = useRef(null);
    const elicitationId = elicitation?.elicitationId;

    useEffect(() => {
        if (!elicitationId) {
            return;
        }

        containerRef.current?.querySelector(FOCUSABLE_CONTROL_SELECTOR)?.focus();
    }, [elicitationId]);

    if (!elicitation) {
        return null;
    }

    if (choiceInterruptOf(elicitation)) {
        return (
            <ChoiceCard
                key={choiceInterruptOf(elicitation).id}
                elicitation={elicitation}
                onSubmit={onSubmit}
                submitting={submitting}
            />
        );
    }

    if (interruptOf(elicitation)) {
        return (
            <ApprovalCard
                key={interruptOf(elicitation).id}
                elicitation={elicitation}
                values={values}
                onChange={onChange}
                onSubmit={onSubmit}
                submitting={submitting}
            />
        );
    }

    const schema = elicitationService.normalizeElicitationSchema(elicitation.requestedSchema);
    const isDirectSchema = !schema.properties && (schema.type || schema.enum || schema.oneOf);

    const nonMetaPropertyEntries = isDirectSchema
        ? [['value', schema]]
        : Object.entries(schema.properties || {}).filter(([fieldName]) => fieldName !== 'chatId');

    const actionField = nonMetaPropertyEntries.length === 1 ? nonMetaPropertyEntries[0][1] : null;
    const isSingleActionField = Boolean(actionField?.enum || actionField?.oneOf);
    const singleActionEnumOptions = isSingleActionField ? getEnumOptions(actionField) : null;
    const singleActionAutoSubmits = Boolean(singleActionEnumOptions && singleActionEnumOptions.length <= 3);

    const hasExplicitCancelOption = nonMetaPropertyEntries.some(([, propertyDef]) => {
        const options = getEnumOptions(propertyDef);
        return options?.some((option) => option.value.toLowerCase() === 'cancel');
    });

    // A dismissible prompt (an A2A agent's) leaves the composer open: typing the move is the way out, so it
    // gets no button of its own for that.
    const offersCancel = !hasExplicitCancelOption && !isDismissibleElicitation(elicitation);
    const fieldNames = new Set(nonMetaPropertyEntries.map(([propertyName]) => propertyName));
    const requiredFieldNames = new Set((Array.isArray(schema.required) ? schema.required : []).filter((fieldName) => fieldNames.has(fieldName)));
    const missingRequired = [...requiredFieldNames].filter((fieldName) => isBlank(values[fieldName]));
    const canSubmitForm = !submitting && missingRequired.length === 0;
    const lastTextFieldName = nonMetaPropertyEntries
        .filter(([, propertyDef]) => rendersTextInput(propertyDef))
        .map(([propertyName]) => propertyName)
        .at(-1);

    const submitOnEnter = (propertyName) => (event) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing || propertyName !== lastTextFieldName || singleActionAutoSubmits) {
            return;
        }

        event.preventDefault();

        if (canSubmitForm) {
            onSubmit();
        }
    };

    const fieldControl = (propertyName, propertyDef) => {
        const currentValue = values[propertyName] ?? '';
        const isReadOnlyField = propertyName === 'chatId';

        // --- Single-select enum (via `enum` or `oneOf`) ---
        const enumOptions = getEnumOptions(propertyDef);
        if (enumOptions) {
            const primaryValue =
                [...enumOptions].reverse().find((option) => PRIMARY_ACTION_KEYWORDS.has(option.value.toUpperCase()))?.value
                ?? enumOptions[enumOptions.length - 1]?.value;

            if (enumOptions.length > 3) {
                return (
                    <Dropdown
                        options={enumOptions}
                        value={currentValue}
                        onChange={(selectedValue) => onChange(propertyName, selectedValue)}
                        disabled={submitting || isReadOnlyField}
                    />
                );
            }

            return (
                <div className="elicitation-boolean-container">
                    {enumOptions.map((option) => {
                        const isSelected = !isSingleActionField && option.value === currentValue;
                        const variantClassName = option.value === primaryValue ? 'elicitation-button-primary' : 'elicitation-button-secondary';

                        return (
                            <button
                                key={option.value}
                                type="button"
                                className={isSelected ? `${variantClassName} elicitation-button-selected` : variantClassName}
                                aria-pressed={isSingleActionField ? undefined : isSelected}
                                disabled={submitting || isReadOnlyField}
                                onClick={() => {
                                    onChange(propertyName, option.value);
                                    if (isSingleActionField) {
                                        onSubmit({ [propertyName]: option.value });
                                    }
                                }}
                            >
                                {option.label}
                            </button>
                        );
                    })}
                    {submitting && isSingleActionField && <SpinnerLabel />}
                </div>
            );
        }

        // --- Multi-select enum (array type) ---
        if (propertyDef?.type === 'array') {
            const multiOptions = getMultiEnumOptions(propertyDef);
            if (multiOptions) {
                const selectedValues = Array.isArray(currentValue) ? currentValue : [];
                const maxItems = propertyDef.maxItems ?? Infinity;

                return (
                    <div className="flex flex-col gap-1">
                        {multiOptions.map((option) => {
                            const isChecked = selectedValues.includes(option.value);
                            const isDisabled = submitting || isReadOnlyField || (!isChecked && selectedValues.length >= maxItems);
                            return (
                                <label key={option.value} className="flex items-center gap-2 text-sm text-slate-100 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={isChecked}
                                        disabled={isDisabled}
                                        onChange={() => {
                                            const updatedValues = isChecked
                                                ? selectedValues.filter((selectedValue) => selectedValue !== option.value)
                                                : [...selectedValues, option.value];
                                            onChange(propertyName, updatedValues);
                                        }}
                                        className="h-4 w-4 rounded border-slate-600 bg-slate-800 text-slate-400"
                                    />
                                    {option.label}
                                </label>
                            );
                        })}
                    </div>
                );
            }
        }

        // --- Number / Integer ---
        if (propertyDef?.type === 'number' || propertyDef?.type === 'integer') {
            return (
                <input
                    type="number"
                    className="mt-1 block w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-400 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
                    placeholder={propertyDef.description || ''}
                    value={currentValue}
                    min={propertyDef.minimum ?? undefined}
                    max={propertyDef.maximum ?? undefined}
                    step={propertyDef.type === 'integer' ? 1 : 'any'}
                    onChange={(event) => onChange(propertyName, event.target.valueAsNumber)}
                    onKeyDown={submitOnEnter(propertyName)}
                    disabled={submitting || isReadOnlyField}
                />
            );
        }

        // --- Plain string ---
        const formatToInputType = { email: 'email', uri: 'url', date: 'date', 'date-time': 'datetime-local' };
        const inputType = formatToInputType[propertyDef?.format] ?? 'text';
        const placeholder = propertyDef?.description || (propertyDef?.format ? `Format: ${propertyDef.format}` : '');

        return (
            <input
                type={inputType}
                className="mt-1 block w-full rounded-md border border-slate-600 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder-slate-400 shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
                placeholder={placeholder}
                value={currentValue}
                minLength={propertyDef?.minLength ?? undefined}
                maxLength={propertyDef?.maxLength ?? undefined}
                onChange={(event) => onChange(propertyName, event.target.value)}
                onKeyDown={submitOnEnter(propertyName)}
                disabled={submitting || isReadOnlyField}
            />
        );
    };

    return (
        <div className="elicitation-container" ref={containerRef}>
            <div className="elicitation-container-title">{elicitation.message}</div>
            <div className="space-y-3">
                {nonMetaPropertyEntries.map(([propertyName, propertyDef]) => (
                    <div key={propertyName}>
                        {propertyDef.title && (
                            <label className="block text-xs font-medium text-slate-300 mb-1">
                                {propertyDef.title}
                                {requiredFieldNames.has(propertyName) && !singleActionAutoSubmits && (
                                    <span className="elicitation-required-marker" aria-hidden="true"> *</span>
                                )}
                            </label>
                        )}
                        {fieldControl(propertyName, propertyDef)}
                    </div>
                ))}
            </div>
            {(!singleActionAutoSubmits || offersCancel) && (
                <div className="mt-3 flex items-center gap-3">
                    {!singleActionAutoSubmits && (
                        <button
                            type="button"
                            className="elicitation-button-primary"
                            onClick={() => onSubmit()}
                            disabled={!canSubmitForm}
                        >
                            Submit
                        </button>
                    )}

                    {offersCancel && (
                        <button
                            type="button"
                            className="elicitation-button-secondary"
                            onClick={() => onSubmit({ action: 'cancel' })}
                            disabled={submitting}
                        >
                            Cancel
                        </button>
                    )}

                    {submitting && !singleActionAutoSubmits && <SpinnerLabel />}
                </div>
            )}
        </div>
    );
}

export default ElicitationPrompt;
