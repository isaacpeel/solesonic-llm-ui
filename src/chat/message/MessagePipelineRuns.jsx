import {useCallback, useState} from 'react';
import PropTypes from 'prop-types';
import PipelineRun from '../../pipeline/PipelineRun.jsx';
import {normalizePipelineRun} from '../../service/PipelineRunService.js';

function MessagePipelineRuns({pipelineRuns}) {
    const [startedRuns, setStartedRuns] = useState([]);

    const addStartedRun = useCallback((pipelineRunId, name) => {
        setStartedRuns((previous) => (previous.some((run) => run.pipelineRunId === pipelineRunId)
            ? previous
            : [...previous, normalizePipelineRun({pipelineRunId, name})]));
    }, []);

    const knownIds = new Set(pipelineRuns.map((pipelineRun) => pipelineRun.pipelineRunId));
    const allRuns = [...pipelineRuns, ...startedRuns.filter((run) => !knownIds.has(run.pipelineRunId))];

    return (
        <div className="message-pipeline-runs">
            {allRuns.map((pipelineRun) => (
                <PipelineRun key={pipelineRun.pipelineRunId} pipelineRun={pipelineRun} onNextStarted={addStartedRun}/>
            ))}
        </div>
    );
}

MessagePipelineRuns.propTypes = {
    pipelineRuns: PropTypes.arrayOf(PropTypes.shape({pipelineRunId: PropTypes.string})).isRequired,
};

export default MessagePipelineRuns;
