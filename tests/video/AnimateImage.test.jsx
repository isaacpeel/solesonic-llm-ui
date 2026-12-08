import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

vi.mock('../../src/service/VideoGenerationService.js', async (importOriginal) => {
    const actual = await importOriginal();
    return {...actual, startVideo: vi.fn(), getVideoMetadata: vi.fn(), fetchVideoBlob: vi.fn()};
});

import AnimateImage from '../../src/video/AnimateImage.jsx';
import {startVideo} from '../../src/service/VideoGenerationService.js';

describe('AnimateImage', () => {
    let onClose;

    beforeEach(() => {
        vi.clearAllMocks();
        onClose = vi.fn();
    });

    it('starts a video from the image under its message and shows it pending', async () => {
        startVideo.mockResolvedValue({videoId: 'v1', status: 'queued', seconds: 8});

        render(<AnimateImage image={{imageId: 'img1'}} messageId="msg1" isOpen onClose={onClose}/>);

        fireEvent.change(screen.getByLabelText('Describe the motion'), {target: {value: 'she turns and smiles'}});
        fireEvent.change(screen.getByLabelText('Seconds'), {target: {value: '8'}});
        fireEvent.click(screen.getByRole('button', {name: 'Start'}));

        await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Generating 8 s video'));
        expect(startVideo).toHaveBeenCalledWith({prompt: 'she turns and smiles', seconds: 8, referenceImageId: 'img1', chatMessageId: 'msg1'});
        expect(onClose).toHaveBeenCalled();
    });

    it('shows why a video could not start', async () => {
        startVideo.mockRejectedValue({serverMessage: 'A video is already being made.', status: 429});

        render(<AnimateImage image={{imageId: 'img1'}} messageId="msg1" isOpen onClose={onClose}/>);

        fireEvent.change(screen.getByLabelText('Describe the motion'), {target: {value: 'move'}});
        fireEvent.click(screen.getByRole('button', {name: 'Start'}));

        await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('already being made'));
    });

    it('will not start without a description or with a length out of range', () => {
        render(<AnimateImage image={{imageId: 'img1'}} messageId="msg1" isOpen onClose={onClose}/>);

        expect(screen.getByRole('button', {name: 'Start'}).disabled).toBe(true);

        fireEvent.change(screen.getByLabelText('Describe the motion'), {target: {value: 'move'}});
        fireEvent.change(screen.getByLabelText('Seconds'), {target: {value: '500'}});
        expect(screen.getByRole('button', {name: 'Start'}).disabled).toBe(true);
    });

    it('renders nothing while closed with nothing to show', () => {
        const {container} = render(<AnimateImage image={{imageId: 'img1'}} messageId="msg1" isOpen={false} onClose={onClose}/>);

        expect(container.firstChild).toBeNull();
    });

    it('closes from its cancel button', () => {
        render(<AnimateImage image={{imageId: 'img1'}} messageId="msg1" isOpen onClose={onClose}/>);

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(onClose).toHaveBeenCalled();
    });
});
