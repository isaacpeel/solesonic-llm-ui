import {describe, it, expect, afterEach, beforeEach, vi} from 'vitest';
import {render, fireEvent, cleanup, screen} from '@testing-library/react';

const refreshUser = vi.fn();
const CROPPED_AVATAR = 'data:image/webp;base64,CROPPED';

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: vi.fn(),
}));

vi.mock('../../src/service/UserAvatarService.js', () => ({
    default: {set: vi.fn().mockResolvedValue(undefined), remove: vi.fn().mockResolvedValue(undefined)},
}));

vi.mock('../../src/util/avatarImage.js', async (importOriginal) => ({
    ...(await importOriginal()),
    avatarDataUrlFromFile: vi.fn(),
}));

vi.mock('../../src/service/AvatarFramingService.js', () => ({
    default: {crop: vi.fn(), cropWithAi: vi.fn()},
}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {success: vi.fn(), error: vi.fn()}),
}));

import {useKeycloak} from '../../src/providers/KeycloakProvider.jsx';
import userAvatarService from '../../src/service/UserAvatarService.js';
import {avatarDataUrlFromFile} from '../../src/util/avatarImage.js';
import {toast} from 'react-toastify';
import avatarFramingService from '../../src/service/AvatarFramingService.js';
import {ImageGenerationError, RATE_LIMITED} from '../../src/service/ImageGenerationService.js';
import AvatarPicker from '../../src/settings/AvatarPicker.jsx';

beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:preview');
    URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

const signInAs = (picture) => {
    useKeycloak.mockReturnValue({user: {given_name: 'Ada', family_name: 'Lovelace', picture}, refreshUser});
};

const chooseFile = (file) => {
    fireEvent.change(document.querySelector('input[type="file"]'), {target: {files: [file]}});
};

describe('AvatarPicker', () => {
    it('falls back to the initials circle with an add prompt and no menu', () => {
        signInAs(undefined);
        render(<AvatarPicker/>);

        expect(screen.queryByText('AL')).not.toBeNull();
        expect(screen.queryByText('Add a photo', {selector: '.avatar-picker-caption'})).not.toBeNull();
        expect(screen.getByRole('button', {name: 'Add a photo'}).getAttribute('aria-haspopup')).toBeNull();
    });

    it('opens the photo picker straight away when there is no photo', () => {
        signInAs(undefined);
        render(<AvatarPicker/>);
        const fileInputClick = vi.spyOn(document.querySelector('input[type="file"]'), 'click');

        fireEvent.click(screen.getByRole('button', {name: 'Add a photo'}));

        expect(fileInputClick).toHaveBeenCalled();
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('renders the stored picture with a click to edit prompt', () => {
        signInAs(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        expect(document.querySelector('img.avatar-picker-image').getAttribute('src')).toBe(CROPPED_AVATAR);
        expect(screen.queryByText('Click to edit')).not.toBeNull();
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('offers upload and remove in a menu when there is a photo', () => {
        signInAs(CROPPED_AVATAR);
        render(<AvatarPicker/>);
        const avatarButton = screen.getByRole('button', {name: 'Edit your photo'});

        fireEvent.click(avatarButton);

        expect(avatarButton.getAttribute('aria-expanded')).toBe('true');
        expect(screen.queryByRole('menuitem', {name: 'Upload a new photo'})).not.toBeNull();
        expect(screen.queryByRole('menuitem', {name: 'Remove photo'})).not.toBeNull();
    });

    it('opens the photo picker from the menu and closes the menu', () => {
        signInAs(CROPPED_AVATAR);
        render(<AvatarPicker/>);
        const fileInputClick = vi.spyOn(document.querySelector('input[type="file"]'), 'click');

        fireEvent.click(screen.getByRole('button', {name: 'Edit your photo'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Upload a new photo'}));

        expect(fileInputClick).toHaveBeenCalled();
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('closes the menu on Escape and on a click outside', () => {
        signInAs(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        fireEvent.click(screen.getByRole('button', {name: 'Edit your photo'}));
        fireEvent.keyDown(document, {key: 'Escape'});
        expect(screen.queryByRole('menu')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Edit your photo'}));
        fireEvent.pointerDown(document.body);
        expect(screen.queryByRole('menu')).toBeNull();
    });

    it('asks before uploading and uploads the photo as is when chosen', async () => {
        signInAs(undefined);
        avatarDataUrlFromFile.mockResolvedValue(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        const file = {name: 'me.png', type: 'image/png'};
        chooseFile(file);

        expect(screen.queryByRole('dialog')).not.toBeNull();
        expect(userAvatarService.set).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('button', {name: 'Use as is'}));

        await vi.waitFor(() => {
            expect(userAvatarService.set).toHaveBeenCalledWith(CROPPED_AVATAR);
        });
        expect(avatarDataUrlFromFile).toHaveBeenCalledWith(file);
        expect(refreshUser).toHaveBeenCalled();
        expect(toast.success).toHaveBeenCalledWith('Avatar updated');
    });

    it('rejects an unsupported file without opening the dialog', () => {
        signInAs(undefined);
        render(<AvatarPicker/>);

        chooseFile({name: 'me.gif', type: 'image/gif'});

        expect(toast.error).toHaveBeenCalled();
        expect(screen.queryByRole('dialog')).toBeNull();
        expect(avatarFramingService.crop).not.toHaveBeenCalled();
        expect(userAvatarService.set).not.toHaveBeenCalled();
    });

    it('toasts the failure and leaves the user untouched when the crop rejects', async () => {
        signInAs(undefined);
        avatarDataUrlFromFile.mockRejectedValue(new Error('The image could not be decoded'));
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Use as is'}));

        await vi.waitFor(() => {
            expect(toast.error).toHaveBeenCalled();
        });
        expect(userAvatarService.set).not.toHaveBeenCalled();
        expect(refreshUser).not.toHaveBeenCalled();
    });

    it('crops with the vision model and uploads the cropped version when the user picks it', async () => {
        signInAs(undefined);
        const cropped = {name: 'avatar-cropped.jpg', type: 'image/jpeg'};
        avatarFramingService.crop.mockResolvedValue(cropped);
        avatarDataUrlFromFile.mockResolvedValue(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        const file = {name: 'me.png', type: 'image/png'};
        chooseFile(file);
        fireEvent.click(screen.getByRole('button', {name: 'Crop'}));

        fireEvent.click(await screen.findByRole('button', {name: 'Use cropped'}));

        await vi.waitFor(() => {
            expect(userAvatarService.set).toHaveBeenCalledWith(CROPPED_AVATAR);
        });
        expect(avatarFramingService.cropWithAi).not.toHaveBeenCalled();
        expect(avatarDataUrlFromFile).toHaveBeenCalledWith(cropped);
    });

    it('shows the progress the service reports while it works', async () => {
        signInAs(undefined);
        let finish;
        avatarFramingService.cropWithAi.mockImplementation((_file, {onProgress}) => {
            onProgress({percent: 42, message: 'Generating, step 8 of 20'});
            return new Promise((resolve) => {
                finish = resolve;
            });
        });
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Crop with AI'}));

        const progressBar = await screen.findByRole('progressbar');
        expect(progressBar.getAttribute('aria-valuenow')).toBe('42');
        expect(screen.queryByText('Generating, step 8 of 20')).not.toBeNull();
        expect(screen.queryByText('42%')).not.toBeNull();
        finish({name: 'x.png', type: 'image/png'});
    });

    it('sends the photo to be cropped and edited and uploads the AI version when the user picks it', async () => {
        signInAs(undefined);
        const framed = {name: 'avatar-framed.png', type: 'image/png'};
        avatarFramingService.cropWithAi.mockResolvedValue(framed);
        avatarDataUrlFromFile.mockResolvedValue(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        const file = {name: 'me.png', type: 'image/png'};
        chooseFile(file);
        fireEvent.click(screen.getByRole('button', {name: 'Crop with AI'}));

        const useAiButton = await screen.findByRole('button', {name: 'Use AI version'});
        expect(avatarFramingService.cropWithAi).toHaveBeenCalledWith(file, expect.objectContaining({signal: expect.anything()}));
        expect(userAvatarService.set).not.toHaveBeenCalled();

        fireEvent.click(useAiButton);

        await vi.waitFor(() => {
            expect(userAvatarService.set).toHaveBeenCalledWith(CROPPED_AVATAR);
        });
        expect(avatarDataUrlFromFile).toHaveBeenCalledWith(framed);
    });

    it('can still use the original after reviewing the AI version', async () => {
        signInAs(undefined);
        avatarFramingService.cropWithAi.mockResolvedValue({name: 'avatar-framed.png', type: 'image/png'});
        avatarDataUrlFromFile.mockResolvedValue(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        const file = {name: 'me.png', type: 'image/png'};
        chooseFile(file);
        fireEvent.click(screen.getByRole('button', {name: 'Crop with AI'}));
        fireEvent.click(await screen.findByRole('button', {name: 'Use original'}));

        await vi.waitFor(() => {
            expect(avatarDataUrlFromFile).toHaveBeenCalledWith(file);
        });
    });

    it('shows why framing failed and offers the original', async () => {
        signInAs(undefined);
        avatarFramingService.cropWithAi.mockRejectedValue(new ImageGenerationError(RATE_LIMITED));
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Crop with AI'}));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toMatch(/Too many images/);
        expect(screen.queryByRole('button', {name: 'Use original'})).not.toBeNull();
        expect(userAvatarService.set).not.toHaveBeenCalled();
    });

    it('shows the reason when the photo cannot be prepared', async () => {
        signInAs(undefined);
        avatarFramingService.crop.mockRejectedValue(new Error('The image could not be decoded'));
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Crop'}));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toMatch(/could not be decoded/);
    });

    it('shows the server reason when no face is found', async () => {
        signInAs(undefined);
        avatarFramingService.crop.mockRejectedValue(Object.assign(new Error('422: POST - /users/x/avatar/framing'),
            {serverMessage: 'No face was found in that photo.'}));
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Crop'}));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toBe('No face was found in that photo.');
    });

    it('cancelling closes the dialog without uploading', () => {
        signInAs(undefined);
        render(<AvatarPicker/>);

        chooseFile({name: 'me.png', type: 'image/png'});
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(userAvatarService.set).not.toHaveBeenCalled();
    });

    it('removes the avatar and refreshes the user', async () => {
        signInAs(CROPPED_AVATAR);
        render(<AvatarPicker/>);

        fireEvent.click(screen.getByRole('button', {name: 'Edit your photo'}));
        fireEvent.click(screen.getByRole('menuitem', {name: 'Remove photo'}));

        await vi.waitFor(() => {
            expect(userAvatarService.remove).toHaveBeenCalled();
            expect(refreshUser).toHaveBeenCalled();
        });
    });
});