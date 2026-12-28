import {describe, it, expect, vi, beforeEach} from 'vitest';
import {render, screen, fireEvent, waitFor} from '@testing-library/react';

vi.mock('../../src/service/UserDirectoryService.js', () => ({
    default: {search: vi.fn()},
    DIRECTORY_PAGE_SIZE: 20,
}));

vi.mock('../../src/service/MediaShareService.js', async (importOriginal) => ({
    ...await importOriginal(),
    default: {share: vi.fn()},
}));

vi.mock('loglevel', () => ({
    default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()},
}));

import ShareMediaDialog from '../../src/mediashare/ShareMediaDialog.jsx';
import mediaShareService, {MEDIA_SHARE_KINDS, shareLink} from '../../src/service/MediaShareService.js';
import userDirectoryService from '../../src/service/UserDirectoryService.js';
import {ApiError} from '../../src/client/ApiClient.js';

const BOB = {userId: 'u-bob', username: 'bob', displayName: 'Bob Brown'};
const CAROL = {userId: 'u-carol', username: 'carol'};
const SHARE = {shareId: 'share-1', kind: 'IMAGE', mediaId: 'img-1', recipientUsername: 'bob', sharedByMe: true};

let onClose;

function renderDialog() {
    onClose = vi.fn();
    return render(<ShareMediaDialog kind={MEDIA_SHARE_KINDS.IMAGE} mediaId="img-1" onClose={onClose}/>);
}

async function choose(username) {
    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByRole('option', {name: new RegExp(username)}));
}

beforeEach(() => {
    vi.clearAllMocks();
    userDirectoryService.search.mockResolvedValue([BOB, CAROL]);
    mediaShareService.share.mockImplementation(async ({username}) => ({...SHARE, shareId: `share-${username}`, recipientUsername: username}));
    Object.assign(navigator, {clipboard: {writeText: vi.fn().mockResolvedValue(undefined)}});
});

describe('ShareMediaDialog', () => {
    it('needs a person before links can be created, and shows no limit hint', () => {
        renderDialog();

        expect(screen.getByRole('heading', {name: 'Share this image'})).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Create links'}).disabled).toBe(true);
        expect(screen.queryByText(/Up to/)).toBeNull();
    });

    it('creates one link per chosen person, each with a copy button', async () => {
        renderDialog();
        await choose('bob');
        await choose('carol');

        expect(screen.queryByText(/Up to/)).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Create links'}));

        expect((await screen.findByLabelText('Link for bob')).value).toBe(shareLink('share-bob'));
        expect(screen.getByLabelText('Link for carol').value).toBe(shareLink('share-carol'));
        expect(mediaShareService.share).toHaveBeenCalledWith({kind: 'IMAGE', mediaId: 'img-1', username: 'bob'});
        expect(mediaShareService.share).toHaveBeenCalledWith({kind: 'IMAGE', mediaId: 'img-1', username: 'carol'});

        fireEvent.click(screen.getAllByRole('button', {name: 'Copy link'})[0]);

        await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalledWith(shareLink('share-bob')));
        expect(await screen.findByRole('button', {name: 'Link copied'})).toBeTruthy();
    });

    it('keeps the people it could not share with and says why', async () => {
        mediaShareService.share.mockImplementation(async ({username}) => {
            if (username === 'carol') {
                throw new ApiError({message: 'nope', status: 404, serverMessage: 'No user with that username.'});
            }
            return {...SHARE, shareId: 'share-bob', recipientUsername: 'bob'};
        });
        renderDialog();
        await choose('bob');
        await choose('carol');

        fireEvent.click(screen.getByRole('button', {name: 'Create links'}));

        expect((await screen.findByRole('alert')).textContent).toBe('carol: No user with that username.');
        expect(screen.getByLabelText('Link for bob')).toBeTruthy();
        expect(screen.getByRole('button', {name: 'Remove carol'})).toBeTruthy();
    });

    it('does not blame the username for any other failure', async () => {
        mediaShareService.share.mockRejectedValue(new ApiError({message: 'Not Found', status: 404}));
        renderDialog();
        await choose('bob');

        fireEvent.click(screen.getByRole('button', {name: 'Create links'}));

        expect((await screen.findByRole('alert')).textContent).toBe('bob: Could not create the link. Please try again.');
    });

    it('keeps create links beside the people field, so an open dropdown never covers it', async () => {
        const {container} = renderDialog();

        const fieldRow = container.ownerDocument.querySelector('.share-media-field-row');
        expect(fieldRow.contains(screen.getByRole('combobox'))).toBe(true);
        expect(fieldRow.contains(screen.getByRole('button', {name: 'Create links'}))).toBe(true);

        fireEvent.focus(screen.getByRole('combobox'));
        await screen.findByRole('option', {name: /bob/});

        expect(screen.getByRole('button', {name: 'Create links'})).toBeTruthy();
        expect(container.ownerDocument.querySelector('.share-media-header').contains(screen.getByRole('button', {name: 'Close'}))).toBe(true);
    });

    it('closes', () => {
        renderDialog();

        fireEvent.click(screen.getByRole('button', {name: 'Close'}));

        expect(onClose).toHaveBeenCalled();
    });
});
