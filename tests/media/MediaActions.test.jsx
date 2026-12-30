import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {ShareIcon} from '@heroicons/react/20/solid';

import {FeatureFlagsContext} from '../../src/context/FeatureFlagsContext.jsx';
import {MediaAction, MediaActions, MediaDetails, MediaDetailsToggle} from '../../src/media/MediaActions.jsx';

const withFlag = (mediaDetails, children) => (
    <FeatureFlagsContext.Provider value={{mediaDetails}}>{children}</FeatureFlagsContext.Provider>
);

describe('MediaActions', () => {
    it('styles a link action and a button action the same way', () => {
        const onClick = vi.fn();
        render(
            <MediaActions>
                <MediaAction label="Download" href="blob:clip" download="clip.mp4"/>
                <MediaAction icon={ShareIcon} label="Share" onClick={onClick}/>
            </MediaActions>,
        );

        const link = screen.getByRole('link', {name: 'Download'});
        const button = screen.getByRole('button', {name: 'Share'});

        expect(link.className).toBe('media-action');
        expect(button.className).toBe('media-action');
        expect(link.getAttribute('download')).toBe('clip.mp4');
        expect(button.querySelector('svg')).not.toBeNull();

        fireEvent.click(button);
        expect(onClick).toHaveBeenCalled();
    });

    it('toggles details and reports whether they are open', () => {
        const onToggle = vi.fn();
        const {rerender} = render(withFlag(true, <MediaDetailsToggle open={false} onToggle={onToggle} controls="details-1"/>));

        const toggle = screen.getByRole('button', {name: /Details/});
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        expect(toggle.getAttribute('aria-controls')).toBe('details-1');

        fireEvent.click(toggle);
        expect(onToggle).toHaveBeenCalled();

        rerender(withFlag(true, <MediaDetailsToggle open onToggle={onToggle} controls="details-1"/>));
        expect(toggle.getAttribute('aria-expanded')).toBe('true');
    });

    it('removes the toggle and an open details panel when the flag is switched off', () => {
        const details = (
            <>
                <MediaDetailsToggle open onToggle={vi.fn()} controls="details-1"/>
                <MediaDetails id="details-1" rows={[{label: 'Size', value: '1280x720'}]}/>
            </>
        );
        const {container, rerender} = render(withFlag(true, details));
        expect(container.querySelector('.media-details')).not.toBeNull();

        rerender(withFlag(false, details));
        expect(container.innerHTML).toBe('');
    });

    it('lists details, with a copy button and prose text where asked', () => {
        const {container} = render(withFlag(true, <MediaDetails id="details-1" rows={[
            {label: 'Prompt', value: 'A fox in snow', copyText: 'A fox in snow', prose: true},
            {label: 'Size', value: '1280x720'},
            {label: 'Seed only copy', copyText: '42'},
        ]}/>));

        const rows = container.querySelectorAll('.media-details-row');
        expect(rows).toHaveLength(3);
        expect(rows[0].querySelector('dd').className).toBe('media-details-prose');
        expect(rows[0].querySelector('dt button')).not.toBeNull();
        expect(rows[1].querySelector('dd').textContent).toBe('1280x720');
        expect(rows[2].querySelector('dd')).toBeNull();
    });
});
