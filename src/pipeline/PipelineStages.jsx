import PropTypes from 'prop-types';
import {CheckCircleIcon, MinusCircleIcon, XCircleIcon} from '@heroicons/react/20/solid';
import {clampPercent} from '../common/ProgressBar.jsx';
import {stageDuration} from '../util/elapsedText.js';
import './PipelineStages.css';

const WAITING = 'waiting';
const RUNNING = 'running';
const DONE = 'done';
const FAILED = 'failed';
const SKIPPED = 'skipped';

const STAGE_PHASES = {
    created: WAITING,
    pending: WAITING,
    blocked: WAITING,
    running: RUNNING,
    success: DONE,
    failure: FAILED,
    error: FAILED,
    killed: FAILED,
};

const STAGE_LABELS = {git: 'Clone'};

const PHASE_ICONS = {
    [DONE]: CheckCircleIcon,
    [FAILED]: XCircleIcon,
    [SKIPPED]: MinusCircleIcon,
};

function stageLabel(name) {
    return STAGE_LABELS[name] ?? `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

function phaseOf(stage, pending) {
    const phase = STAGE_PHASES[stage.state] ?? SKIPPED;

    return phase === WAITING && !pending ? SKIPPED : phase;
}

function phaseText(phase, state) {
    switch (phase) {
        case WAITING:
            return 'Waiting';
        case RUNNING:
            return 'Running';
        case DONE:
            return 'Done';
        case FAILED:
            return state === 'killed' ? 'Stopped' : 'Failed';
        default:
            return 'Not run';
    }
}

function detailText(stage, phase) {
    const count = phase === RUNNING && stage.total > 1 ? `${stage.done} of ${stage.total}` : null;
    const duration = phase === WAITING || phase === SKIPPED ? null : stageDuration(stage.startedAt, stage.finishedAt, phase === RUNNING);

    return [count ?? phaseText(phase, stage.state), duration].filter(Boolean).join(' · ');
}

function filledPercent(stage, phase) {
    if (phase === DONE || phase === FAILED) {
        return 100;
    }

    return phase === RUNNING && stage.total > 0 ? stage.done / stage.total * 100 : 0;
}

function PipelineStages({stages, percent, label, pending}) {
    const shown = stages.map((stage) => ({...stage, phase: phaseOf(stage, pending)}));

    return (
        <div className="pipeline-stages" style={{'--stage-count': shown.length}}>
            {label && (
                <div className="progress-bar-label">
                    <span className="progress-bar-label-text">{label}</span>
                    <span className="progress-bar-percent">{clampPercent(percent)}%</span>
                </div>
            )}
            <div className="pipeline-stages-bar"
                 {...(label
                     ? {role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100,
                         'aria-valuenow': clampPercent(percent)}
                     : {'aria-hidden': true})}>
                {shown.map((stage) => (
                    <div key={stage.name} className="pipeline-stages-segment" data-stage={stage.name} data-phase={stage.phase}>
                        <div className="pipeline-stages-fill" style={{width: `${filledPercent(stage, stage.phase)}%`}}/>
                    </div>
                ))}
            </div>
            <ol className="pipeline-stages-list" aria-label="Stages">
                {shown.map((stage) => {
                    const PhaseIcon = PHASE_ICONS[stage.phase];

                    return (
                        <li key={stage.name} className="pipeline-stage" data-stage={stage.name} data-phase={stage.phase}
                            aria-current={stage.phase === RUNNING ? 'step' : undefined}>
                            {PhaseIcon
                                ? <PhaseIcon className="pipeline-stage-icon" aria-hidden="true"/>
                                : <span className="pipeline-stage-icon pipeline-stage-ring" aria-hidden="true"/>}
                            <span className="pipeline-stage-name">{stageLabel(stage.name)}</span>
                            <span className="pipeline-stage-detail">{detailText(stage, stage.phase)}</span>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}

PipelineStages.propTypes = {
    stages: PropTypes.arrayOf(PropTypes.shape({
        name: PropTypes.string.isRequired,
        state: PropTypes.string,
        done: PropTypes.number,
        total: PropTypes.number,
        startedAt: PropTypes.string,
        finishedAt: PropTypes.string,
    })).isRequired,
    percent: PropTypes.number,
    label: PropTypes.string,
    pending: PropTypes.bool,
};

export default PipelineStages;
