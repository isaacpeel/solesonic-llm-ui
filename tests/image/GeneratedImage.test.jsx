import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

vi.mock('../../src/hooks/useGeneratedImageUrl.js', () => ({
    default: vi.fn(),
}));

vi.mock('../../src/context/useFeatureFlags.jsx', () => ({useFeatureFlags: () => ({mediaDetails: true})}));

import GeneratedImage from '../../src/image/GeneratedImage.jsx';
import useGeneratedImageUrl from '../../src/hooks/useGeneratedImageUrl.js';

const COMPLETED_IMAGE = {
    imageId: 'image-1',
    imageUrl: '/api/images/image-1',
    prompt: 'a lighthouse on a cliff in a storm',
    seed: 8339331079448168597n.toString(),
    width: 1024,
    height: 1024,
    steps: 4,
    elapsedSeconds: 8.2,
};

beforeEach(() => {
    useGeneratedImageUrl.mockReturnValue({objectUrl: 'blob:image-1', loading: false, error: null});
});

afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe('GeneratedImage', () => {
    it('renders nothing without an image id', () => {
        const {container} = render(<GeneratedImage image={{prompt: 'a lighthouse'}}/>);

        expect(container.firstChild).toBeNull();
    });

    it('uses the prompt as alt text', () => {
        render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(screen.getByAltText('a lighthouse on a cliff in a storm')).toBeTruthy();
    });

    it('falls back to a generic alt when there is no prompt', () => {
        render(<GeneratedImage image={{...COMPLETED_IMAGE, prompt: ''}}/>);

        expect(screen.getByAltText('Generated image')).toBeTruthy();
    });

    it('reserves the frame before the bytes arrive', () => {
        useGeneratedImageUrl.mockReturnValue({objectUrl: null, loading: true, error: null});

        const {container} = render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(container.querySelector('.generated-image-frame')).toBeTruthy();
        expect(container.querySelector('img')).toBeNull();
        expect(screen.getByLabelText('Loading image')).toBeTruthy();
    });

    it('gives the frame the shape of the image', () => {
        const {container} = render(<GeneratedImage image={{...COMPLETED_IMAGE, width: 768, height: 1344}}/>);

        expect(container.querySelector('.generated-image').dataset.orientation).toBe('portrait');
        expect(container.querySelector('.generated-image-frame').style.aspectRatio).toBe('768 / 1344');
    });

    it('renders a message rather than a broken image when the URL 404s', () => {
        useGeneratedImageUrl.mockReturnValue({objectUrl: null, loading: false, error: 'missing'});

        const {container} = render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(container.querySelector('img')).toBeNull();
        expect(screen.getByText('This image is no longer available.')).toBeTruthy();
    });

    it('lazy-loads the picture', () => {
        const {container} = render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(container.querySelector('img').getAttribute('loading')).toBe('lazy');
    });

    it('keeps elapsed time behind a details toggle', () => {
        render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(screen.queryByText('8.2s')).toBeNull();

        fireEvent.click(screen.getByText('Details'));

        expect(screen.getByText('8.2s')).toBeTruthy();
        expect(screen.getByText('1024×1024')).toBeTruthy();
    });

    it('offers no details toggle when there is no provenance to show', () => {
        render(<GeneratedImage image={{imageId: 'image-1'}}/>);

        expect(screen.queryByText('Details')).toBeNull();
    });

    it('offers animate in the footer actions when it can animate', () => {
        const onAnimate = vi.fn();
        const {container} = render(<GeneratedImage image={COMPLETED_IMAGE} onExpand={vi.fn()} onAnimate={onAnimate}/>);

        const actionLabels = Array.from(container.querySelectorAll('.media-action'))
            .map((actionButton) => actionButton.textContent.replace(/\s+/g, ' ').trim());

        expect(actionLabels).toEqual(['Full size', 'Animate', 'Details▾']);

        fireEvent.click(screen.getByRole('button', {name: 'Animate'}));

        expect(onAnimate).toHaveBeenCalled();
    });

    it('leaves full size and details as the only footer actions', () => {
        const {container} = render(<GeneratedImage image={COMPLETED_IMAGE} onExpand={vi.fn()}/>);

        const actionLabels = Array.from(container.querySelectorAll('.media-action'))
            .map((actionButton) => actionButton.textContent.replace(/\s+/g, ' ').trim());

        expect(actionLabels).toEqual(['Full size', 'Details▾']);
    });

    it('offers full size only when the caller can host a lightbox', () => {
        const onExpand = vi.fn();
        const {rerender} = render(<GeneratedImage image={COMPLETED_IMAGE}/>);

        expect(screen.queryByText('Full size')).toBeNull();

        rerender(<GeneratedImage image={COMPLETED_IMAGE} onExpand={onExpand}/>);

        fireEvent.click(screen.getByText('Full size'));

        expect(onExpand).toHaveBeenCalledTimes(1);
        expect(onExpand.mock.calls[0][0].objectUrl).toBe('blob:image-1');
        expect(onExpand.mock.calls[0][0].description).toBe('a lighthouse on a cliff in a storm');
    });

    it('disables full size while the bytes are still loading', () => {
        useGeneratedImageUrl.mockReturnValue({objectUrl: null, loading: true, error: null});

        render(<GeneratedImage image={COMPLETED_IMAGE} onExpand={vi.fn()}/>);

        expect(screen.getByText('Full size').closest('button').disabled).toBe(true);
    });
});
