import {describe, it, expect, afterEach, vi} from 'vitest';
import {render, fireEvent, cleanup} from '@testing-library/react';
import {AvatarImage, initialsFor} from '../../src/common/UserAvatar.jsx';

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('initialsFor', () => {
    it('uses given and family name initials', () => {
        expect(initialsFor({given_name: 'Ada', family_name: 'Lovelace'})).toBe('AL');
    });

    it('falls back to the username, then a question mark', () => {
        expect(initialsFor({preferred_username: 'ada'})).toBe('A');
        expect(initialsFor({})).toBe('?');
    });
});

describe('AvatarImage', () => {
    const fallback = <span className="fallback">AB</span>;

    it('renders the image when there is a src', () => {
        const {container} = render(
            <AvatarImage src="data:image/webp;base64,AAA=" alt="">{fallback}</AvatarImage>
        );

        const image = container.querySelector('img');
        expect(image).not.toBeNull();
        expect(image.getAttribute('src')).toBe('data:image/webp;base64,AAA=');
        expect(container.querySelector('.fallback')).toBeNull();
    });

    it('renders the fallback when there is no src', () => {
        const {container} = render(<AvatarImage src={null}>{fallback}</AvatarImage>);

        expect(container.querySelector('img')).toBeNull();
        expect(container.querySelector('.fallback')).not.toBeNull();
    });

    it('renders the fallback when the image fails to load', () => {
        const {container} = render(
            <AvatarImage src="data:image/webp;base64,BROKEN=" alt="">{fallback}</AvatarImage>
        );

        fireEvent.error(container.querySelector('img'));

        expect(container.querySelector('.fallback')).not.toBeNull();
    });
});