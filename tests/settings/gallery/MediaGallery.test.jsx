import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createPortal} from 'react-dom';

import MediaGallery from '../../../src/settings/gallery/MediaGallery.jsx';
import {useKeycloak} from '../../../src/providers/KeycloakProvider.jsx';
import generatedImageService from '../../../src/service/GeneratedImageService.js';
import * as videoService from '../../../src/service/VideoGenerationService.js';
import * as model3dService from '../../../src/service/Model3dService.js';
import mediaAdminService from '../../../src/service/MediaAdminService.js';
import attachmentService from '../../../src/service/AttachmentService.js';

vi.mock('../../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: vi.fn(),
}));

vi.mock('../../../src/hooks/useGeneratedImageUrl.js', () => ({
    default: (imageId, {admin = false} = {}) => ({objectUrl: imageId ? `blob:${admin ? 'admin:' : ''}${imageId}` : null, loading: false, error: null}),
}));

vi.mock('../../../src/service/GeneratedImageService.js', () => ({
    default: {
        findMyImages: vi.fn(),
        findAllImages: vi.fn(),
        renameImage: vi.fn(),
        renameImageAdmin: vi.fn(),
        deleteImage: vi.fn(),
        deleteImageAdmin: vi.fn(),
    },
}));

vi.mock('../../../src/service/AttachmentService.js', () => ({
    default: {fetchAttachmentBlob: vi.fn()},
}));

vi.mock('../../../src/service/MediaAdminService.js', () => ({
    default: {findOwners: vi.fn()},
}));

vi.mock('../../../src/service/VideoGenerationService.js', async (importOriginal) => ({
    ...(await importOriginal()),
    listVideos: vi.fn(),
    listAllVideos: vi.fn(),
    fetchVideoBlob: vi.fn(),
    fetchVideoBlobAdmin: vi.fn(),
    fetchVideoThumbnailBlob: vi.fn(),
    fetchVideoThumbnailBlobAdmin: vi.fn(),
    renameVideo: vi.fn(),
    renameVideoAdmin: vi.fn(),
    deleteVideo: vi.fn(),
    deleteVideoAdmin: vi.fn(),
}));

vi.mock('../../../src/service/Model3dService.js', async (importOriginal) => ({
    ...(await importOriginal()),
    listModels3d: vi.fn(),
    listAllModels3d: vi.fn(),
    fetchModel3dFile: vi.fn(),
    fetchModel3dFileAdmin: vi.fn(),
    fetchModel3dThumbnail: vi.fn(),
    fetchModel3dThumbnailAdmin: vi.fn(),
    renameModel3d: vi.fn(),
    deleteModel3d: vi.fn(),
    deleteModel3dAdmin: vi.fn(),
}));

vi.mock('../../../src/model3d/Model3dViewer.jsx', () => ({
    default: ({label, zoomSlot}) => (
        <>
            <div role="img" aria-label={label}/>
            {zoomSlot && createPortal(<button type="button">Reset zoom</button>, zoomSlot)}
        </>
    ),
}));

const paged = (content) => ({content, page: {totalPages: content.length > 0 ? 1 : 0}});

const IMAGE_NEW = {imageId: 'img-new', name: 'Sunset', prompt: 'a sunset', width: 512, height: 512, contentType: 'image/webp', created: '2026-12-06T10:00:00Z'};
const IMAGE_OLD = {imageId: 'img-old', prompt: 'a forest', created: '2026-12-01T10:00:00Z'};
const VIDEO_MID = {videoId: 'vid-mid', prompt: 'a fox runs', status: 'completed', seconds: 8, size: '1280x720',
    contentType: 'video/mp4', thumbnailUrl: '/videos/vid-mid/thumbnail', thumbnailContentType: 'image/jpeg',
    referenceImageId: 'img-source', created: '2026-12-04T10:00:00Z'};

const MODEL = {modelId: '12345678-aaaa', kind: 'part', prompt: 'a bracket', status: 'completed', formats: ['stl', '3mf', 'step'],
    dimensionsMm: [60, 40, 4], created: '2026-12-05T10:00:00Z'};

function asUser({roles = []} = {}) {
    useKeycloak.mockReturnValue({hasRole: (role) => roles.includes(role)});
}

function renderGallery({admin = false} = {}) {
    return render(
        <MemoryRouter initialEntries={[admin ? '/admin/gallery/all' : '/gallery']}>
            <Routes>
                <Route path="/gallery" element={<MediaGallery/>}/>
                <Route path="/admin/gallery/:level" element={<MediaGallery section="admin"/>}/>
            </Routes>
        </MemoryRouter>
    );
}

const tileLabels = () => screen.queryAllByRole('button', {name: /^Open (image|video|3D model) /})
    .map((tile) => tile.getAttribute('aria-label'));

beforeEach(() => {
    vi.clearAllMocks();
    globalThis.URL.createObjectURL = vi.fn((blob) => `blob:${blob.type || 'video'}`);
    globalThis.URL.revokeObjectURL = vi.fn();
    generatedImageService.findMyImages.mockResolvedValue(paged([IMAGE_NEW, IMAGE_OLD]));
    generatedImageService.findAllImages.mockResolvedValue(paged([{...IMAGE_NEW, userId: 'u-1', username: 'ada'}]));
    videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo(VIDEO_MID)]));
    videoService.listAllVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo({...VIDEO_MID, userId: 'u-2', username: 'bob'})]));
    model3dService.listModels3d.mockResolvedValue(paged([]));
    model3dService.listAllModels3d.mockResolvedValue(paged([]));
    model3dService.fetchModel3dFile.mockImplementation(async () => new Blob(['solid']));
    model3dService.fetchModel3dFileAdmin.mockImplementation(async () => new Blob(['solid']));
    model3dService.fetchModel3dThumbnail.mockResolvedValue(new Blob(['png'], {type: 'image/png'}));
    model3dService.fetchModel3dThumbnailAdmin.mockResolvedValue(new Blob(['png'], {type: 'image/png'}));
    mediaAdminService.findOwners.mockResolvedValue([
        {userId: 'u-1', username: 'ada'},
        {userId: 'u-2', username: 'bob'},
        {userId: 'u-3', username: null},
    ]);
    attachmentService.fetchAttachmentBlob.mockResolvedValue(new Blob(['png'], {type: 'image/png'}));
    videoService.fetchVideoBlob.mockResolvedValue(new Blob(['mp4']));
    videoService.fetchVideoBlobAdmin.mockResolvedValue(new Blob(['mp4']));
    videoService.fetchVideoThumbnailBlob.mockResolvedValue(new Blob(['jpg'], {type: 'image/jpeg'}));
    videoService.fetchVideoThumbnailBlobAdmin.mockResolvedValue(new Blob(['jpg'], {type: 'image/jpeg'}));
});

afterEach(() => {
    document.body.style.overflow = '';
});

describe('MediaGallery feed', () => {
    it('shows images and videos together, newest first', async () => {
        asUser();

        renderGallery();

        await waitFor(() => expect(tileLabels()).toEqual([
            'Open image Sunset',
            'Open video a fox runs',
            'Open image a forest',
        ]));
        expect(generatedImageService.findMyImages).toHaveBeenCalledWith(0, 20);
        expect(videoService.listVideos).toHaveBeenCalledWith(0, 20);
    });

    it('lists only videos when the Videos filter is chosen', async () => {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));
        generatedImageService.findMyImages.mockClear();

        fireEvent.click(screen.getByRole('radio', {name: 'Videos'}));

        await waitFor(() => expect(tileLabels()).toEqual(['Open video a fox runs']));
        expect(generatedImageService.findMyImages).not.toHaveBeenCalled();
    });

    it('lists only images when the Images filter is chosen', async () => {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('radio', {name: 'Images'}));

        await waitFor(() => expect(tileLabels()).toEqual(['Open image Sunset', 'Open image a forest']));
    });

    it('says so when there is nothing yet', async () => {
        asUser();
        generatedImageService.findMyImages.mockResolvedValue(paged([]));
        videoService.listVideos.mockResolvedValue(paged([]));

        renderGallery();

        await waitFor(() => expect(screen.getByText('No images, videos or 3D models yet.')).toBeDefined());
    });

    it('has no user filter outside the admin section', async () => {
        asUser({roles: ['image-admin']});

        renderGallery();

        await waitFor(() => expect(tileLabels()).toHaveLength(3));
        expect(screen.queryByLabelText('User')).toBeNull();
        expect(mediaAdminService.findOwners).not.toHaveBeenCalled();
    });
});

describe('MediaGallery video thumbnails', () => {
    const videoTilePicture = () => screen.getByRole('button', {name: 'Open video a fox runs'}).querySelector('img');

    it('shows the video service\'s still on a video tile', async () => {
        asUser();

        renderGallery();

        await waitFor(() => expect(videoTilePicture()?.getAttribute('src')).toBe('blob:image/jpeg'));
        expect(videoService.fetchVideoThumbnailBlob).toHaveBeenCalledWith('vid-mid', expect.anything());
    });

    it('falls back to the source image when the still cannot be had', async () => {
        asUser();
        videoService.fetchVideoThumbnailBlob.mockRejectedValue(Object.assign(new Error('gone'), {status: 404}));

        renderGallery();

        await waitFor(() => expect(videoTilePicture()?.getAttribute('src')).toBe('blob:img-source'));
    });

    it('asks for no still before the video is finished', async () => {
        asUser();
        videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo({
            ...VIDEO_MID, status: 'in_progress', thumbnailUrl: null,
        })]));

        renderGallery();

        await waitFor(() => expect(screen.getByText('Generating…')).toBeDefined());
        expect(videoService.fetchVideoThumbnailBlob).not.toHaveBeenCalled();
        expect(videoTilePicture()?.getAttribute('src')).toBe('blob:img-source');
    });

    it('fetches another user\'s still through the admin endpoint', async () => {
        asUser({roles: ['image-admin']});

        renderGallery({admin: true});

        await waitFor(() => expect(videoService.fetchVideoThumbnailBlobAdmin).toHaveBeenCalledWith('vid-mid', expect.anything()));
        expect(videoService.fetchVideoThumbnailBlob).not.toHaveBeenCalled();
    });

    it('does not start a video on its own, and shows its still until played', async () => {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        await waitFor(() => expect(document.querySelector('video.media-viewer-media')).not.toBeNull());
        const player = document.querySelector('video.media-viewer-media');
        expect(player.autoplay).toBe(false);
        expect(player.hasAttribute('autoplay')).toBe(false);
        await waitFor(() => expect(player.getAttribute('poster')).toBe('blob:image/jpeg'));
    });

    it('always revalidates a still rather than trusting the browser cache', async () => {
        const {default: apiClient} = await import('../../../src/client/ApiClient.js');
        const actual = await vi.importActual('../../../src/service/VideoGenerationService.js');
        const getBlob = vi.spyOn(apiClient, 'getBlob').mockResolvedValue(new Blob());

        await actual.fetchVideoThumbnailBlob('vid-1');
        await actual.fetchVideoThumbnailBlobAdmin('vid-1');

        expect(getBlob).toHaveBeenNthCalledWith(1, expect.stringMatching(/\/videos\/vid-1\/thumbnail$/), expect.objectContaining({cache: 'no-cache'}));
        expect(getBlob).toHaveBeenNthCalledWith(2, expect.stringMatching(/\/videos\/admin\/vid-1\/thumbnail$/), expect.objectContaining({cache: 'no-cache'}));
        getBlob.mockRestore();
    });

    it('names a video download by its MIME type', async () => {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        const download = await screen.findByRole('link', {name: 'Download'});
        expect(download.getAttribute('download')).toBe('a-fox-runs-vid-mid.mp4');
        expect(screen.getByText('video/mp4')).toBeDefined();
    });
});

describe('MediaViewer layout', () => {
    async function openVideo(video = VIDEO_MID) {
        asUser();
        videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo(video)]));
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));
        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        return screen.getByRole('dialog', {name: 'Video viewer'});
    }

    it('puts the title, a one-line summary, the actions and the reference images together at the top of the panel', async () => {
        const viewer = await openVideo();
        const panel = within(viewer).getByRole('complementary', {name: 'Details'});

        expect(within(panel).getByRole('heading', {name: 'a fox runs'})).toBeDefined();
        expect(within(panel).getByText(/^Video · 8 s · 1280x720 · /)).toBeDefined();
        expect(within(panel).getByRole('button', {name: 'Rename a fox runs'})).toBeDefined();
        expect(within(panel).getByRole('button', {name: 'Delete a fox runs'})).toBeDefined();

        const sections = Array.from(panel.querySelectorAll('section')).map((section) => section.getAttribute('aria-label'));
        expect(sections).toEqual(['Reference images', 'Prompt', 'Information']);
    });

    it('lays out the metadata as labelled pairs', async () => {
        const viewer = await openVideo({...VIDEO_MID, fileSizeBytes: 4089446, model: 'solesonic-video'});
        const information = within(viewer).getByRole('region', {name: 'Information'});

        const pairs = Array.from(information.querySelectorAll('.media-viewer-detail'))
            .map((pair) => [pair.querySelector('dt').textContent, pair.querySelector('dd').textContent]);
        expect(pairs.map(([label]) => label)).toEqual(['Created', 'Length', 'Resolution', 'File size', 'Format', 'Model']);
        expect(Object.fromEntries(pairs)).toMatchObject({
            Length: '8 s', Resolution: '1280x720', 'File size': '3.9 MB', Format: 'video/mp4', Model: 'solesonic-video',
        });
    });

    it('switches between the prompt as written and as the service rewrote it', async () => {
        const viewer = await openVideo({...VIDEO_MID, revisedPrompt: 'A red fox trots through snow'});
        const prompt = within(viewer).getByRole('region', {name: 'Prompt'});

        expect(within(prompt).getByRole('tab', {name: 'Your prompt'}).getAttribute('aria-selected')).toBe('true');
        expect(within(prompt).getByText('a fox runs')).toBeDefined();

        fireEvent.click(within(prompt).getByRole('tab', {name: 'Rewritten'}));

        expect(within(prompt).getByText('A red fox trots through snow')).toBeDefined();
        expect(within(prompt).queryByText('a fox runs')).toBeNull();
    });

    it('shows one plain prompt when it was not rewritten', async () => {
        const viewer = await openVideo();
        const prompt = within(viewer).getByRole('region', {name: 'Prompt'});

        expect(within(prompt).queryByRole('tab')).toBeNull();
        expect(within(prompt).getByRole('heading', {name: 'Prompt'})).toBeDefined();
    });

    it('copies the prompt shown', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {value: {writeText}, configurable: true});
        const viewer = await openVideo({...VIDEO_MID, revisedPrompt: 'A red fox trots through snow'});
        const prompt = within(viewer).getByRole('region', {name: 'Prompt'});

        fireEvent.click(within(prompt).getByRole('tab', {name: 'Rewritten'}));
        fireEvent.click(within(prompt).getByRole('button', {name: 'Copy prompt'}));

        await waitFor(() => expect(within(prompt).getByRole('button', {name: 'Prompt copied'})).toBeDefined());
        expect(writeText).toHaveBeenCalledWith('A red fox trots through snow');
    });

    it('hides and shows the details panel', async () => {
        const viewer = await openVideo();

        expect(viewer.classList.contains('media-viewer--info-open')).toBe(true);

        fireEvent.click(within(viewer).getByRole('button', {name: 'Hide details'}));
        expect(viewer.classList.contains('media-viewer--info-open')).toBe(false);

        fireEvent.click(within(viewer).getByRole('button', {name: 'Show details'}));
        expect(viewer.classList.contains('media-viewer--info-open')).toBe(true);
    });

    it('keeps the prompt version choice per item', async () => {
        const viewer = await openVideo({...VIDEO_MID, revisedPrompt: 'A red fox trots through snow'});

        fireEvent.click(within(viewer).getByRole('tab', {name: 'Rewritten'}));
        fireEvent.click(within(viewer).getByRole('button', {name: 'Previous'}));
        fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', {name: 'Next'}));

        expect(within(screen.getByRole('dialog')).getByRole('tab', {name: 'Your prompt'}).getAttribute('aria-selected')).toBe('true');
    });
});

describe('MediaViewer reference images', () => {
    it('shows the image a video was animated from, opening full size', async () => {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        const viewer = screen.getByRole('dialog', {name: 'Video viewer'});
        expect(within(viewer).getByText('Reference images')).toBeDefined();
        const link = within(viewer).getByRole('link', {name: 'Open reference image full size'});
        expect(link.getAttribute('href')).toBe('blob:img-source');
        expect(link.getAttribute('target')).toBe('_blank');
        expect(attachmentService.fetchAttachmentBlob).not.toHaveBeenCalled();
    });

    it('shows an image uploaded to the chat that a video was made from', async () => {
        asUser();
        videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo({
            ...VIDEO_MID, referenceImageId: null, referenceAttachmentId: 'att-1',
        })]));
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        const link = await screen.findByRole('link', {name: 'Open uploaded reference image full size'});
        expect(link.getAttribute('href')).toBe('blob:image/png');
        expect(attachmentService.fetchAttachmentBlob).toHaveBeenCalledWith('att-1');
    });

    it('says so when the reference image is gone', async () => {
        asUser();
        attachmentService.fetchAttachmentBlob.mockRejectedValue(Object.assign(new Error('gone'), {status: 404}));
        videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo({
            ...VIDEO_MID, referenceImageId: null, referenceAttachmentId: 'att-1',
        })]));
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        await waitFor(() => expect(screen.getByText('No longer available')).toBeDefined());
    });

    it('has no reference section for a video made from a prompt alone, or for an image', async () => {
        asUser();
        videoService.listVideos.mockResolvedValue(paged([videoService.normalizeGeneratedVideo({
            ...VIDEO_MID, referenceImageId: null,
        })]));
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));
        expect(screen.queryByText('Reference images')).toBeNull();

        fireEvent.click(screen.getByRole('button', {name: 'Previous'}));
        expect(screen.getByRole('dialog', {name: 'Image viewer'})).toBeDefined();
        expect(screen.queryByText('Reference images')).toBeNull();
    });
});

describe('MediaGallery 3D models', () => {
    const openModel = async (model = MODEL) => {
        asUser();
        model3dService.listModels3d.mockResolvedValue(paged([model3dService.normalizeGenerated3dModel(model)]));
        renderGallery();
        fireEvent.click(await screen.findByRole('button', {name: 'Open 3D model a bracket'}));

        return screen.getByRole('dialog', {name: '3D model viewer'});
    };

    it('lists models among the other media, without loading their files', async () => {
        asUser();
        model3dService.listModels3d.mockResolvedValue(paged([model3dService.normalizeGenerated3dModel(MODEL)]));

        renderGallery();

        await waitFor(() => expect(tileLabels()).toEqual([
            'Open image Sunset', 'Open 3D model a bracket', 'Open video a fox runs', 'Open image a forest',
        ]));
        expect(model3dService.fetchModel3dFile).not.toHaveBeenCalled();

        fireEvent.click(screen.getByRole('radio', {name: '3D models'}));
        await waitFor(() => expect(tileLabels()).toEqual(['Open 3D model a bracket']));
    });

    it('shows a still on a model tile, and an icon when there is none', async () => {
        asUser();
        model3dService.fetchModel3dThumbnail.mockImplementation(async (modelId) => {
            if (modelId === MODEL.modelId) {
                return new Blob(['png'], {type: 'image/png'});
            }

            throw Object.assign(new Error('gone'), {status: 404});
        });
        model3dService.listModels3d.mockResolvedValue(paged([
            MODEL, {...MODEL, modelId: 'no-still', prompt: 'a clip'}, {...MODEL, modelId: 'pending', prompt: 'a hook', status: 'in_progress'},
        ].map(model3dService.normalizeGenerated3dModel)));

        renderGallery();

        const tile = await screen.findByRole('button', {name: 'Open 3D model a bracket'});
        await waitFor(() => expect(tile.querySelector('img')?.getAttribute('src')).toBe('blob:image/png'));
        const withoutStill = screen.getByRole('button', {name: 'Open 3D model a clip'});
        await waitFor(() => expect(withoutStill.querySelector('.media-tile-placeholder-icon')).not.toBeNull());
        expect(withoutStill.querySelector('img')).toBeNull();
        expect(model3dService.fetchModel3dThumbnail).not.toHaveBeenCalledWith('pending', expect.anything());
    });

    it('opens a model with its preview, size and files, and no sharing', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function record() {
            click.names = [...(click.names || []), this.download];
        });
        const viewer = await openModel();

        expect(await within(viewer).findByRole('img', {name: 'a bracket'})).toBeDefined();
        expect(within(viewer).getByText(/^3D model · 60 × 40 × 4 mm · /)).toBeDefined();
        expect(within(viewer).getByText('CAD part')).toBeDefined();
        expect(within(viewer).queryByRole('button', {name: /^Share/})).toBeNull();

        fireEvent.click(within(viewer).getByRole('button', {name: 'Download STEP'}));

        await waitFor(() => expect(click.names).toEqual(['a-bracket-12345678.step']));
        click.mockRestore();
    });

    it('puts the zoom buttons left of the downloads', async () => {
        const viewer = await openModel();
        await within(viewer).findByRole('button', {name: 'Reset zoom'});

        const actions = within(viewer).getByRole('button', {name: 'Download STL'}).parentElement;
        const names = [...actions.querySelectorAll('button')].map((button) => button.textContent.trim());
        expect(names.slice(0, 2)).toEqual(['Reset zoom', 'STL']);
    });

    it('says why a model failed, and offers no files', async () => {
        const viewer = await openModel({...MODEL, status: 'failed', errorMessage: 'No design passed its checks.'});

        expect(within(viewer).getByText('No design passed its checks.')).toBeDefined();
        expect(within(viewer).queryByRole('button', {name: /^Download/})).toBeNull();
        expect(model3dService.fetchModel3dFile).not.toHaveBeenCalled();
    });

    it('renames and deletes a model', async () => {
        model3dService.renameModel3d.mockResolvedValue(model3dService.normalizeGenerated3dModel({...MODEL, name: 'Bracket'}));
        model3dService.deleteModel3d.mockResolvedValue(null);
        const viewer = await openModel();

        fireEvent.click(within(viewer).getByRole('button', {name: 'Rename a bracket'}));
        fireEvent.change(within(viewer).getByLabelText('Name'), {target: {value: 'Bracket'}});
        fireEvent.click(within(viewer).getByRole('button', {name: 'Save name'}));

        await waitFor(() => expect(within(viewer).getByRole('heading', {name: 'Bracket'})).toBeDefined());
        expect(within(viewer).getByText('CAD part')).toBeDefined();

        fireEvent.click(within(viewer).getByRole('button', {name: 'Delete Bracket'}));
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Delete 3D model?'})).getByRole('button', {name: 'Delete'}));

        await waitFor(() => expect(model3dService.deleteModel3d).toHaveBeenCalledWith(MODEL.modelId));
        await waitFor(() => expect(tileLabels()).toHaveLength(3));
    });

    it('uses the admin endpoints for another user\'s model', async () => {
        asUser({roles: ['image-admin']});
        model3dService.listAllModels3d.mockResolvedValue(paged([
            model3dService.normalizeGenerated3dModel({...MODEL, userId: 'u-1', username: 'ada'}),
        ]));
        renderGallery({admin: true});

        fireEvent.click(await screen.findByRole('button', {name: 'Open 3D model a bracket'}));

        expect(await screen.findByRole('img', {name: 'a bracket'})).toBeDefined();
        expect(screen.getByText('by ada')).toBeDefined();
        expect(model3dService.fetchModel3dThumbnailAdmin).toHaveBeenCalledWith(MODEL.modelId, expect.anything());
        expect(model3dService.fetchModel3dThumbnail).not.toHaveBeenCalled();
        expect(model3dService.fetchModel3dFileAdmin).toHaveBeenCalledWith(MODEL.modelId, 'stl', expect.anything());
        expect(model3dService.fetchModel3dFile).not.toHaveBeenCalled();
    });
});

describe('MediaGallery admin section', () => {
    it('lists every user\'s media through the admin endpoints, naming owners', async () => {
        asUser({roles: ['image-admin']});

        renderGallery({admin: true});

        await waitFor(() => expect(tileLabels()).toHaveLength(2));
        expect(generatedImageService.findAllImages).toHaveBeenCalledWith({}, 0, 20);
        expect(videoService.listAllVideos).toHaveBeenCalledWith({}, 0, 20);
        const owners = Array.from(document.querySelectorAll('.media-tile-caption-owner')).map((owner) => owner.textContent);
        expect(owners).toEqual(['ada', 'bob']);
    });

    it('offers the users who own media by username, with no user id field', async () => {
        asUser({roles: ['image-admin']});

        renderGallery({admin: true});

        const select = screen.getByLabelText('User');
        await waitFor(() => expect(within(select).getAllByRole('option').map((option) => option.textContent))
            .toEqual(['All users', 'ada', 'bob', 'Unknown user']));
        expect(select.value).toBe('');
        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.queryByRole('button', {name: 'Apply'})).toBeNull();
    });

    it('narrows both listings to the chosen user at once, and back to everyone', async () => {
        asUser({roles: ['image-admin']});
        renderGallery({admin: true});
        await waitFor(() => expect(tileLabels()).toHaveLength(2));
        await waitFor(() => expect(within(screen.getByLabelText('User')).getAllByRole('option')).toHaveLength(4));

        fireEvent.change(screen.getByLabelText('User'), {target: {value: 'u-2'}});

        await waitFor(() => expect(generatedImageService.findAllImages).toHaveBeenCalledWith({userId: 'u-2'}, 0, 20));
        expect(videoService.listAllVideos).toHaveBeenCalledWith({userId: 'u-2'}, 0, 20);

        generatedImageService.findAllImages.mockClear();
        fireEvent.change(screen.getByLabelText('User'), {target: {value: ''}});

        await waitFor(() => expect(generatedImageService.findAllImages).toHaveBeenCalledWith({}, 0, 20));
    });

    it('still lists everyone when the users cannot be loaded', async () => {
        asUser({roles: ['image-admin']});
        mediaAdminService.findOwners.mockRejectedValue(new Error('down'));

        renderGallery({admin: true});

        await waitFor(() => expect(screen.getByText('Could not load users')).toBeDefined());
        expect(tileLabels()).toHaveLength(2);
    });

    it('loads another user\'s image through the admin endpoint, in the tile and the viewer', async () => {
        asUser({roles: ['image-admin']});
        renderGallery({admin: true});

        const tile = await screen.findByRole('button', {name: 'Open image Sunset'});
        await waitFor(() => expect(tile.querySelector('img')?.getAttribute('src')).toBe('blob:admin:img-new'));

        fireEvent.click(tile);

        const viewer = await screen.findByRole('dialog');
        expect(viewer.querySelector('img[src="blob:admin:img-new"]')).not.toBeNull();
    });

    it('loads the image another user\'s video was made from through the admin endpoint', async () => {
        asUser({roles: ['image-admin']});
        renderGallery({admin: true});

        fireEvent.click(await screen.findByRole('button', {name: 'Open video a fox runs'}));

        const link = await screen.findByRole('link', {name: 'Open reference image full size'});
        expect(link.getAttribute('href')).toBe('blob:admin:img-source');
    });

    it('plays another user\'s video through the admin content endpoint', async () => {
        asUser({roles: ['image-admin']});
        renderGallery({admin: true});
        await waitFor(() => expect(tileLabels()).toHaveLength(2));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));

        await waitFor(() => expect(videoService.fetchVideoBlobAdmin).toHaveBeenCalledWith('vid-mid', expect.anything()));
        expect(videoService.fetchVideoBlob).not.toHaveBeenCalled();
    });

    it('renders nothing for a non-admin', async () => {
        asUser();

        const {container} = renderGallery({admin: true});

        await waitFor(() => expect(container.innerHTML).toBe(''));
        expect(generatedImageService.findAllImages).not.toHaveBeenCalled();
    });
});

describe('MediaViewer', () => {
    async function openFirstTile() {
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));
        fireEvent.click(screen.getByRole('button', {name: 'Open image Sunset'}));

        return screen.getByRole('dialog', {name: 'Image viewer'});
    }

    it('opens the item full size with its details', async () => {
        const viewer = await openFirstTile();

        expect(within(viewer).getByRole('img', {name: 'Sunset'}).getAttribute('src')).toBe('blob:img-new');
        expect(within(viewer).getByText('1 of 3')).toBeDefined();
        expect(within(viewer).getByText('512×512')).toBeDefined();
        expect(within(viewer).getByText('a sunset')).toBeDefined();
    });

    it('steps through the feed with the arrow keys and the buttons', async () => {
        const viewer = await openFirstTile();

        fireEvent.keyDown(viewer, {key: 'ArrowRight'});

        await waitFor(() => expect(screen.getByRole('dialog', {name: 'Video viewer'})).toBeDefined());
        expect(screen.getByText('2 of 3')).toBeDefined();
        await waitFor(() => expect(document.querySelector('video.media-viewer-media')).not.toBeNull());

        fireEvent.click(screen.getByRole('button', {name: 'Next'}));
        expect(screen.getByText('3 of 3')).toBeDefined();
        expect(screen.getByRole('button', {name: 'Next'}).disabled).toBe(true);

        fireEvent.keyDown(screen.getByRole('dialog'), {key: 'ArrowLeft'});
        expect(screen.getByText('2 of 3')).toBeDefined();
    });

    it('closes on Escape', async () => {
        const viewer = await openFirstTile();

        fireEvent.keyDown(viewer, {key: 'Escape'});

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('offers a download once the media has loaded', async () => {
        const viewer = await openFirstTile();

        const download = within(viewer).getByRole('link', {name: 'Download'});
        expect(download.getAttribute('href')).toBe('blob:img-new');
        expect(download.getAttribute('download')).toBe('sunset-img-new.webp');
    });

    it('renames the item in place', async () => {
        generatedImageService.renameImage.mockResolvedValue({...IMAGE_NEW, name: 'Dusk'});
        const viewer = await openFirstTile();

        fireEvent.click(within(viewer).getByRole('button', {name: 'Rename Sunset'}));
        fireEvent.change(within(viewer).getByLabelText('Name'), {target: {value: ' Dusk '}});
        fireEvent.click(within(viewer).getByRole('button', {name: 'Save name'}));

        await waitFor(() => expect(within(viewer).getByRole('heading', {name: 'Dusk'})).toBeDefined());
        expect(generatedImageService.renameImage).toHaveBeenCalledWith('img-new', 'Dusk');
        expect(screen.getByRole('button', {name: 'Open image Dusk'})).toBeDefined();
    });

    it('deletes the item and moves on to the next one', async () => {
        generatedImageService.deleteImage.mockResolvedValue(null);
        const viewer = await openFirstTile();

        fireEvent.click(within(viewer).getByRole('button', {name: 'Delete Sunset'}));
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Delete image?'})).getByRole('button', {name: 'Delete'}));

        await waitFor(() => expect(screen.getByRole('dialog', {name: 'Video viewer'})).toBeDefined());
        expect(generatedImageService.deleteImage).toHaveBeenCalledWith('img-new');
        expect(screen.getByText('1 of 2')).toBeDefined();
        expect(tileLabels()).toEqual(['Open video a fox runs', 'Open image a forest']);
    });

    it('deletes a video through the video endpoint', async () => {
        videoService.deleteVideo.mockResolvedValue(null);
        asUser();
        renderGallery();
        await waitFor(() => expect(tileLabels()).toHaveLength(3));

        fireEvent.click(screen.getByRole('button', {name: 'Open video a fox runs'}));
        fireEvent.click(screen.getByRole('button', {name: 'Delete a fox runs'}));
        fireEvent.click(within(screen.getByRole('dialog', {name: 'Delete video?'})).getByRole('button', {name: 'Delete'}));

        await waitFor(() => expect(videoService.deleteVideo).toHaveBeenCalledWith('vid-mid'));
        await waitFor(() => expect(tileLabels()).toEqual(['Open image Sunset', 'Open image a forest']));
    });
});
