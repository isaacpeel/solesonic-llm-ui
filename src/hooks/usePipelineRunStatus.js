import useJobStatus from './useJobStatus.js';
import {getPipelineRunMetadata, isPipelineRunFollowed} from '../service/PipelineRunService.js';

const PIPELINE_RUN_JOB = {
    idField: 'pipelineRunId',
    isPending: isPipelineRunFollowed,
    fetchStatus: (pipelineRunId) => getPipelineRunMetadata(pipelineRunId),
};

function usePipelineRunStatus(pipelineRun) {
    return useJobStatus(pipelineRun, PIPELINE_RUN_JOB);
}

export default usePipelineRunStatus;
