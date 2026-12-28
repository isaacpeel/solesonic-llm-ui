import {describe, it, expect, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';
import {AI, USER} from '../../src/chat/message/ChatMessage.jsx';
import {extractGeneratedVideos} from '../../src/service/ChatService.js';

function renderMutations() {
    const setChatHistory = vi.fn();
    const {result} = renderHook(() => useChatHistoryMutations({
        setChatHistory,
        setChatId: vi.fn(),
        adoptedChatIdRef: {current: null},
    }));

    const applyLastUpdate = (previousHistory) => setChatHistory.mock.calls.at(-1)[0](previousHistory);

    return {mutations: result.current, applyLastUpdate};
}

describe('upsertGeneratedVideos', () => {
    it('adds a new video to the last assistant turn', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const history = [{type: USER, text: 'make a video'}, {type: AI, text: 'Starting it now.'}];

        mutations.upsertGeneratedVideos([{videoId: 'v1', status: 'queued'}]);

        expect(applyLastUpdate(history)[1].generatedVideos).toEqual([{videoId: 'v1', status: 'queued'}]);
    });

    it('updates a known video wherever it is, without adding it again', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const history = [
            {type: AI, text: 'Started.', generatedVideos: [{videoId: 'v1', status: 'queued', prompt: 'waves'}]},
            {type: USER, text: 'thanks'},
            {type: AI, text: 'You are welcome.'},
        ];

        mutations.upsertGeneratedVideos([{videoId: 'v1', status: 'completed', progress: 100}]);

        const updated = applyLastUpdate(history);
        expect(updated[0].generatedVideos).toEqual([{videoId: 'v1', status: 'completed', progress: 100, prompt: 'waves'}]);
        expect(updated[2].generatedVideos).toBeUndefined();
    });

    it('leaves the history alone when there is nothing to do', () => {
        const {mutations, applyLastUpdate} = renderMutations();
        const history = [{type: USER, text: 'hi'}];

        mutations.upsertGeneratedVideos([{videoId: 'v1', status: 'queued'}]);

        expect(applyLastUpdate(history)).toBe(history);
    });
});

describe('extractGeneratedVideos', () => {
    it('reads one video from a video frame or several from a finished turn', () => {
        expect(extractGeneratedVideos({videoId: 'v1', status: 'queued'})).toHaveLength(1);
        expect(extractGeneratedVideos({generatedVideos: [{videoId: 'v1'}, {videoId: 'v2'}, {status: 'no id'}]})
            .map((video) => video.videoId)).toEqual(['v1', 'v2']);
        expect(extractGeneratedVideos({text: 'nothing'})).toEqual([]);
    });
});
