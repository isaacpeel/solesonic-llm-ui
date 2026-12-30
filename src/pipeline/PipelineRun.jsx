import {useState} from 'react';
import PropTypes from 'prop-types';
import {ArrowTopRightOnSquareIcon, CheckCircleIcon, XCircleIcon} from '@heroicons/react/20/solid';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../media/MediaActions.jsx';
import usePipelineRunStatus from '../hooks/usePipelineRunStatus.js';
import {PIPELINE_SUCCESS, agentStatusLabel, isPipelineRunPending} from '../service/PipelineRunService.js';
import ProgressBar from '../common/ProgressBar.jsx';
import {durationText, elapsedText, finishedText} from '../util/elapsedText.js';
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

function PipelineRun({pipelineRun}) {
    const current = usePipelineRunStatus(pipelineRun);
    const [isDetailsOpen, setIsDetailsOpen] = useState(false);

    if (!current?.pipelineRunId) {
        return null;
    }

    const pending = isPipelineRunPending(current);
    const succeeded = current.status === PIPELINE_SUCCESS;
    const target = targetOf(current);
    const ResultIcon = succeeded ? CheckCircleIcon : XCircleIcon;
    const runText = `Run ${current.run}`;
    const detailsId = `pipeline-run-details-${current.pipelineRunId}`;
    const detailText = (pending
        ? [runText, elapsedText(current.started)]
        : [!succeeded && stoppedText(current.progressMessage), runText, durationText(current.started, current.finished), finishedText(current.finished)]
    ).filter(Boolean).join(' · ');
    const detailRows = [
        {label: 'Pipeline', value: current.name},
        current.branch && {label: 'Branch', value: current.branch},
        current.commit && {label: 'Commit', value: current.commit.slice(0, 12), copyText: current.commit},
    ].filter(Boolean);

    return (
        <div className="pipeline-run" data-status={current.status}>
            <div className="pipeline-run-frame">
                <div className={`pipeline-run-status${pending || succeeded ? '' : ' pipeline-run-status--error'}`}
                     role={pending || succeeded ? 'status' : 'alert'}>
                    <span className="pipeline-run-status-title">
                        {!pending && <ResultIcon className="pipeline-run-result-icon" aria-hidden="true"/>}
                        {pending ? `Deploying ${target}…` : endedTitle(current.status, target)}
                    </span>
                    {(pending || succeeded) && (
                        <div className="pipeline-run-progress">
                            <ProgressBar percent={succeeded ? 100 : current.progress}
                                         label={succeeded ? 'Finished' : current.progressMessage || 'Waiting to start'}/>
                        </div>
                    )}
                    <span className="pipeline-run-status-detail">{detailText}</span>
                </div>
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
            </div>
            <MediaActions>
                {current.url && (
                    <MediaAction icon={ArrowTopRightOnSquareIcon} label="Open in Woodpecker" href={current.url}
                                 target="_blank" rel="noopener noreferrer"/>
                )}
                <MediaDetailsToggle
                    open={isDetailsOpen}
                    onToggle={() => setIsDetailsOpen((previousValue) => !previousValue)}
                    controls={detailsId}
                />
            </MediaActions>
            {isDetailsOpen && <MediaDetails id={detailsId} rows={detailRows}/>}
        </div>
    );
}

PipelineRun.propTypes = {
    pipelineRun: PropTypes.shape({
        pipelineRunId: PropTypes.string,
        name: PropTypes.string,
        run: PropTypes.number,
        status: PropTypes.string,
        progress: PropTypes.number,
        progressMessage: PropTypes.string,
        agents: PropTypes.arrayOf(PropTypes.shape({name: PropTypes.string, state: PropTypes.string})),
    }).isRequired,
};

export default PipelineRun;
