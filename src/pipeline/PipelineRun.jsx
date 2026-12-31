import {useEffect} from 'react';
import PropTypes from 'prop-types';
import {ArrowTopRightOnSquareIcon, CheckCircleIcon, XCircleIcon} from '@heroicons/react/20/solid';
import {MediaAction, MediaActions} from '../media/MediaActions.jsx';
import usePipelineRunStatus from '../hooks/usePipelineRunStatus.js';
import {PIPELINE_SUCCESS, agentStatusLabel, isNextDeployWaiting, isPipelineRunPending} from '../service/PipelineRunService.js';
import PipelineStages from './PipelineStages.jsx';
import ProgressBar from '../common/ProgressBar.jsx';
import MessageCopyButton from '../chat/message/MessageCopyButton.jsx';
import {clockTime, durationText, elapsedText} from '../util/elapsedText.js';
import './PipelineRun.css';

function targetOf({agents, name}) {
    if (agents.length === 0) {
        return name;
    }

    return agents.length === 1 ? agents[0].name : `${agents.length} agents`;
}

function endedTitle(status, target) {
    switch (status) {
        case PIPELINE_SUCCESS:
            return `Deployed ${target}`;
        case 'killed':
        case 'canceled':
            return `The deploy of ${target} was stopped`;
        case 'declined':
            return `The deploy of ${target} was declined`;
        case 'skipped':
            return `The deploy of ${target} was skipped`;
        default:
            return `The deploy of ${target} failed`;
    }
}

function stoppedText(progressMessage) {
    return progressMessage ? `Stopped while ${progressMessage.charAt(0).toLowerCase()}${progressMessage.slice(1)}` : null;
}

function timeWith(iso, note) {
    return [clockTime(iso), note].filter(Boolean).join(' · ') || null;
}

function PipelineRun({pipelineRun, onNextStarted}) {
    const current = usePipelineRunStatus(pipelineRun);
    const nextId = current?.next?.pipelineRunId;
    const nextName = current?.next?.name;

    useEffect(() => {
        if (nextId) {
            onNextStarted?.(nextId, nextName);
        }
    }, [nextId, nextName, onNextStarted]);

    if (!current?.pipelineRunId) {
        return null;
    }

    const pending = isPipelineRunPending(current);
    const succeeded = current.status === PIPELINE_SUCCESS;
    const target = targetOf(current);
    const percent = succeeded ? 100 : current.progress;
    const label = succeeded ? 'Finished' : current.progressMessage || 'Waiting to start';
    const hasStages = current.stages.length > 0;
    const ResultIcon = succeeded ? CheckCircleIcon : XCircleIcon;
    const stopped = !pending && !succeeded ? stoppedText(current.progressMessage) : null;
    const facts = [
        {label: 'Branch', value: current.branch},
        {label: 'Commit', value: current.commit?.slice(0, 7), copyText: current.commit},
        {label: 'Started', value: timeWith(current.started, pending ? elapsedText(current.started)?.replace('started ', '') : null)},
        !pending && {label: 'Finished', value: timeWith(current.finished, durationText(current.started, current.finished))},
    ].filter((fact) => fact && fact.value !== null && fact.value !== undefined && fact.value !== '');

    return (
        <div className="pipeline-run" data-status={current.status}>
            <div className="pipeline-run-frame">
                <div className={`pipeline-run-status${pending || succeeded ? '' : ' pipeline-run-status--error'}`}
                     role={pending || succeeded ? 'status' : 'alert'}>
                    <span className="pipeline-run-status-title">
                        {!pending && <ResultIcon className="pipeline-run-result-icon" aria-hidden="true"/>}
                        {pending ? `Deploying ${target}…` : endedTitle(current.status, target)}
                    </span>
                    {!hasStages && (pending || succeeded) && <ProgressBar percent={percent} label={label}/>}
                    {stopped && <span>{stopped}</span>}
                </div>
                {hasStages && (
                    <PipelineStages stages={current.stages} percent={percent} pending={pending}
                                    label={pending || succeeded ? label : null}/>
                )}
                <dl className="pipeline-run-facts">
                    {facts.map(({label, value, copyText}) => (
                        <div key={label}>
                            <dt>{label}</dt>
                            <dd>
                                {value}
                                {copyText && <MessageCopyButton text={copyText}/>}
                            </dd>
                        </div>
                    ))}
                </dl>
                {current.agents.length > 1 && (
                    <ul className="pipeline-run-agents" aria-label="Agents">
                        {current.agents.map((agent) => (
                            <li key={agent.name} className="pipeline-run-agent" data-status={agent.state}>
                                <span className="pipeline-run-agent-name">{agent.name}</span>
                                <span className="pipeline-run-agent-status">{agentStatusLabel(agent.state)}</span>
                            </li>
                        ))}
                    </ul>
                )}
                {isNextDeployWaiting(current) && <p className="pipeline-run-next">Next: {current.next.name}</p>}
                {current.next?.message && (
                    <p className="pipeline-run-next pipeline-run-status--error" role="alert">{current.next.message}</p>
                )}
            </div>
            {current.url && (
                <MediaActions>
                    <MediaAction icon={ArrowTopRightOnSquareIcon} label="Open in Woodpecker" href={current.url}
                                 target="_blank" rel="noopener noreferrer"/>
                </MediaActions>
            )}
        </div>
    );
}

PipelineRun.propTypes = {
    pipelineRun: PropTypes.shape({
        pipelineRunId: PropTypes.string,
        name: PropTypes.string,
        status: PropTypes.string,
        progress: PropTypes.number,
        progressMessage: PropTypes.string,
        agents: PropTypes.arrayOf(PropTypes.shape({name: PropTypes.string, state: PropTypes.string})),
        stages: PropTypes.arrayOf(PropTypes.shape({name: PropTypes.string, state: PropTypes.string})),
        next: PropTypes.shape({
            name: PropTypes.string,
            run: PropTypes.number,
            message: PropTypes.string,
            pipelineRunId: PropTypes.string,
        }),
    }).isRequired,
    onNextStarted: PropTypes.func,
};

export default PipelineRun;
