import {describe, it, expect, vi} from 'vitest';
import {renderHook} from '@testing-library/react';
import useChatHistoryMutations from '../../src/hooks/useChatHistoryMutations.js';
import {AI, USER} from '../../src/chat/message/ChatMessage.jsx';
import chatService, {CUSTOM_MODEL_3D} from '../../src/service/ChatService.js';

describe('3D models in a chat', () => {
    it('adds a new model to the last turn and later updates it where it is', () => {
        const setChatHistory = vi.fn();
        const {result} = renderHook(() => useChatHistoryMutations({setChatHistory, setChatId: vi.fn(), adoptedChatIdRef: {current: null}}));
        const apply = (history) => setChatHistory.mock.calls.at(-1)[0](history);

        result.current.upsertGenerated3dModels([{modelId: 'm1', status: 'queued', kind: 'part'}]);
        const started = apply([{type: USER, text: 'make a bracket'}, {type: AI, text: 'Started.'}]);
        expect(started[1].generated3dModels).toEqual([{modelId: 'm1', status: 'queued', kind: 'part'}]);

        result.current.upsertGenerated3dModels([{modelId: 'm1', status: 'completed'}]);
        const finished = apply([...started, {type: AI, text: 'Something else.'}]);
        expect(finished[1].generated3dModels).toEqual([{modelId: 'm1', status: 'completed', kind: 'part'}]);
        expect(finished[2].generated3dModels).toBeUndefined();
    });

    it('routes the side-channel event', () => {
        const attachGenerated3dModels = vi.fn();

        chatService.handleStreamChunk({
            event: 'CUSTOM',
            data: JSON.stringify({name: CUSTOM_MODEL_3D, value: {modelId: 'm1', status: 'queued'}}),
        }, {attachGenerated3dModels});

        expect(attachGenerated3dModels).toHaveBeenCalledWith([expect.objectContaining({modelId: 'm1', status: 'queued'})]);
    });
});
