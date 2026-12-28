import useJobStatus from './useJobStatus.js';
import {getModel3dMetadata, isModel3dPending} from '../service/Model3dService.js';

const MODEL_3D_JOB = {
    idField: 'modelId',
    isPending: isModel3dPending,
    fetchStatus: (modelId) => getModel3dMetadata(modelId),
};

function useModel3dStatus(model) {
    return useJobStatus(model, MODEL_3D_JOB);
}

export default useModel3dStatus;
