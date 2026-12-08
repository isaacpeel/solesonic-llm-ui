import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';

vi.mock('../../../src/hooks/useGeneratedImageUrl.js', () => ({
    default: () => ({objectUrl: 'blob:image', loading: false, error: null}),
}));

vi.mock('../../../src/hooks/useSignedInUserId.js', () => ({
    default: () => 'user-1',
}));

import MessageGeneratedImages from '../../../src/chat/message/MessageGeneratedImages.jsx';

const IMAGE = {imageId: 'img-1', userId: 'user-1', prompt: 'a cat'};

describe('MessageGeneratedImages', () => {
    it('opens the motion form from the animate action and closes it on cancel', () => {
        render(<MessageGeneratedImages images={[IMAGE]} onExpand={vi.fn()} messageId="msg-1"/>);

        expect(screen.queryByLabelText('Describe the motion')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Animate'}));

        expect(screen.getByLabelText('Describe the motion')).toBeTruthy();

        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(screen.queryByLabelText('Describe the motion')).toBeNull();
    });

    it('offers no animate action before the message has an id', () => {
        render(<MessageGeneratedImages images={[IMAGE]} onExpand={vi.fn()}/>);

        expect(screen.queryByRole('button', {name: 'Animate'})).toBeNull();
    });
});
