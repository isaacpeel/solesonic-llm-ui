import useJobStatus from './useJobStatus.js';
import {getVideoMetadata, isVideoPending} from '../service/VideoGenerationService.js';

export {FAST_POLL_MILLISECONDS, SLOW_POLL_MILLISECONDS, SLOW_AFTER_MILLISECONDS} from './useJobStatus.js';

const VIDEO_JOB = {
    idField: 'videoId',
    isPending: isVideoPending,
    fetchStatus: (videoId) => getVideoMetadata(videoId),
};

function useVideoStatus(video) {
    return useJobStatus(video, VIDEO_JOB);
}

export default useVideoStatus;
