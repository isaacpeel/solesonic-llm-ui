import PropTypes from 'prop-types';
import PipelineRun from '../../pipeline/PipelineRun.jsx';

function MessagePipelineRuns({pipelineRuns}) {
    return (
        <div className="message-pipeline-runs">
            {pipelineRuns.map((pipelineRun) => (
                <PipelineRun key={pipelineRun.pipelineRunId} pipelineRun={pipelineRun}/>
            ))}
        </div>
    );
}

MessagePipelineRuns.propTypes = {
    pipelineRuns: PropTypes.arrayOf(PropTypes.shape({pipelineRunId: PropTypes.string})).isRequired,
};

export default MessagePipelineRuns;
