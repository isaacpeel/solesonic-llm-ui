import {useEffect, useId, useState} from 'react';
import {CheckIcon, ChevronDownIcon, ExclamationTriangleIcon, StopCircleIcon} from '@heroicons/react/20/solid';
import ProgressBar from '../../common/ProgressBar.jsx';
import {TOOL_ERROR, TOOL_OK, TOOL_RUNNING, formatDuration, percentStep, summarizeToolCalls} from './toolActivity.js';
import './ToolActivity.css';

function useNow(active) {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        if (!active) {
            return undefined;
        }

        const intervalId = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(intervalId);
    }, [active]);

    return now;
}

function counted(count, noun) {
    return `${count} ${noun}${count === 1 ? '' : 's'}`;
}

function activeLabel({summary, runningName, currentStep, expanded}) {
    if (currentStep && (!expanded || summary.total === 0)) {
        return currentStep;
    }

    return summary.total > 1
        ? `Running ${runningName} · ${counted(summary.total, 'tool call')}`
        : `Running ${runningName}`;
}

function finishedLabel(summary, stepCount) {
    return [
        summary.total > 0 && counted(summary.total, 'tool call'),
        stepCount > 0 && counted(stepCount, 'step'),
        summary.totalMs > 0 && formatDuration(summary.totalMs),
        summary.failed > 0 && `${summary.failed} failed`,
    ].filter(Boolean).join(' · ');
}

function StatusIcon({status, streaming}) {
    if (status === TOOL_RUNNING) {
        return streaming
            ? <span className="tool-activity-spinner" aria-hidden="true"/>
            : <StopCircleIcon className="tool-activity-icon tool-activity-icon--stopped" aria-hidden="true"/>;
    }

    if (status === TOOL_ERROR) {
        return <ExclamationTriangleIcon className="tool-activity-icon tool-activity-icon--error" aria-hidden="true"/>;
    }

    return <CheckIcon className="tool-activity-icon tool-activity-icon--ok" aria-hidden="true"/>;
}

function rowResult(toolCall, streaming, now) {
    if (toolCall.status === TOOL_RUNNING) {
        return streaming ? formatDuration(now - toolCall.startedAt) : 'stopped';
    }

    const duration = formatDuration(toolCall.durationMs);
    return toolCall.status === TOOL_ERROR ? `failed${duration ? ` · ${duration}` : ''}` : duration;
}

function StepRow({text, active}) {
    const progress = active ? percentStep(text) : null;

    return (
        <li className="tool-activity-step">
            <StatusIcon status={active ? TOOL_RUNNING : TOOL_OK} streaming={active}/>
            {progress
                ? <ProgressBar percent={progress.percent} label={progress.label}/>
                : <span className="tool-activity-step-text">{text}</span>}
        </li>
    );
}

function StepList({steps, active, nested}) {
    return (
        <ol className={`tool-activity-steps${nested ? ' tool-activity-steps--nested' : ''}`}>
            {steps.map((text, index) => (
                <StepRow key={index} text={text} active={active && index === steps.length - 1}/>
            ))}
        </ol>
    );
}

function ToolActivity({toolCalls, steps, streaming = false, answerStarted = false}) {
    const [expandedChoice, setExpandedChoice] = useState(null);
    const detailsId = useId();
    const calls = Array.isArray(toolCalls) ? toolCalls : [];
    const stepTexts = Array.isArray(steps) ? steps : [];
    const summary = summarizeToolCalls(calls);
    const now = useNow(streaming && summary.running > 0);

    if (calls.length === 0 && stepTexts.length === 0) {
        return null;
    }

    const active = streaming && (summary.running > 0 || (calls.length === 0 && !answerStarted));
    const expanded = expandedChoice ?? (streaming && !answerStarted && calls.length > 0);
    const runningCall = calls.findLast((toolCall) => toolCall.status === TOOL_RUNNING);
    const currentStep = stepTexts.at(-1);
    const collapsedProgress = active && !expanded ? percentStep(currentStep) : null;
    const headerStatus = active
        ? TOOL_RUNNING
        : summary.failed > 0 ? TOOL_ERROR : TOOL_OK;
    const label = active
        ? activeLabel({summary, runningName: runningCall?.name, currentStep, expanded})
        : finishedLabel(summary, stepTexts.length);

    return (
        <div className="tool-activity">
            <button
                type="button"
                className="tool-activity-header"
                aria-expanded={expanded}
                aria-controls={detailsId}
                onClick={() => setExpandedChoice(!expanded)}
            >
                <StatusIcon status={headerStatus} streaming={streaming}/>
                <span className="tool-activity-label" aria-live="polite">{label}</span>
                <ChevronDownIcon className={`tool-activity-chevron${expanded ? ' tool-activity-chevron--open' : ''}`} aria-hidden="true"/>
            </button>
            {collapsedProgress && (
                <div className="tool-activity-progress">
                    <ProgressBar percent={collapsedProgress.percent}/>
                </div>
            )}
            {expanded && (
                <div id={detailsId} className="tool-activity-details">
                    {calls.length > 0 && (
                        <ul className="tool-activity-list">
                            {calls.map((toolCall) => (
                                <li key={toolCall.toolCallId} className={`tool-activity-row tool-activity-row--${toolCall.status}`}>
                                    <StatusIcon status={toolCall.status} streaming={streaming}/>
                                    <span className="tool-activity-name">{toolCall.name}</span>
                                    {toolCall.arguments && (
                                        <span className="tool-activity-arguments" title={toolCall.arguments}>{toolCall.arguments}</span>
                                    )}
                                    <span className="tool-activity-result">{rowResult(toolCall, streaming, now)}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {stepTexts.length > 0 && (
                        <StepList steps={stepTexts} active={active} nested={calls.length === 1}/>
                    )}
                </div>
            )}
        </div>
    );
}

export default ToolActivity;
