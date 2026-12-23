import {render, screen, waitFor, fireEvent, within} from '@testing-library/react';
import {MemoryRouter} from 'react-router';
import {describe, it, vi, expect, beforeEach} from 'vitest';

vi.mock('../../../src/service/MemoryCategoryService.js', () => ({
    default: {
        findCategories: vi.fn(),
        addCategory: vi.fn(),
        renameCategory: vi.fn(),
        mergeCategory: vi.fn(),
    },
}));

import MemoryCategories from '../../../src/settings/memory/MemoryCategories.jsx';
import memoryCategoryService from '../../../src/service/MemoryCategoryService.js';

const CATEGORIES = [
    {path: 'media.films', kinds: ['PREFERENCE'], adminAdded: false},
    {path: 'tv', kinds: ['FACT'], adminAdded: false},
    {path: 'tv.favorites', kinds: ['FACT', 'PREFERENCE'], adminAdded: false},
    {path: 'zoo', kinds: [], adminAdded: true},
];

const refusal = (status, serverMessage) => Object.assign(new Error(String(status)), {status, serverMessage});

const renderCategories = async (categories = CATEGORIES) => {
    memoryCategoryService.findCategories.mockResolvedValue(categories);
    render(<MemoryRouter><MemoryCategories/></MemoryRouter>);
    await waitFor(() => expect(screen.getByLabelText('New category')).toBeDefined());
    await waitFor(() => expect(memoryCategoryService.findCategories).toHaveBeenCalled());
};

const region = (name) => screen.findByRole('region', {name});
const linksIn = (section) => within(section).getAllByRole('link').map((link) => [link.textContent, link.getAttribute('href')]);
const addCategory = (path) => {
    fireEvent.change(screen.getByLabelText('New category'), {target: {value: path}});
    fireEvent.click(screen.getByRole('button', {name: 'Add category'}));
};

describe('MemoryCategories', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('draws a tree under each kind, with groups that hold no memory of their own', async () => {
        await renderCategories();

        expect(linksIn(await region('fact'))).toEqual([
            ['tv', '/admin/memory/all?kind=FACT&category=tv'],
            ['favorites', '/admin/memory/all?kind=FACT&category=tv.favorites'],
        ]);
        expect(linksIn(await region('preference'))).toEqual([
            ['media', '/admin/memory/all?kind=PREFERENCE&category=media'],
            ['films', '/admin/memory/all?kind=PREFERENCE&category=media.films'],
            ['tv', '/admin/memory/all?kind=PREFERENCE&category=tv'],
            ['favorites', '/admin/memory/all?kind=PREFERENCE&category=tv.favorites'],
        ]);
        expect(screen.queryByRole('region', {name: 'instruction'})).toBeNull();
    });

    it('lists unused categories separately', async () => {
        await renderCategories();

        const unused = await region('Unused');

        expect(within(unused).getByText('zoo')).toBeDefined();
        expect(within(unused).queryByText('tv')).toBeNull();
    });

    it('does not call a group unused while a category under it has memories', async () => {
        await renderCategories([
            {path: 'tv', kinds: [], adminAdded: true},
            {path: 'tv.favorites', kinds: ['FACT'], adminAdded: false},
        ]);

        expect(within(await region('fact')).getByRole('link', {name: 'tv'})).toBeDefined();
        expect(screen.queryByRole('region', {name: 'Unused'})).toBeNull();
    });

    it('says when there are no categories', async () => {
        await renderCategories([]);

        expect(await screen.findByText('No categories yet.')).toBeDefined();
    });

    it('shows an added category without a page reload', async () => {
        await renderCategories([]);
        memoryCategoryService.addCategory.mockResolvedValue({path: 'work', kinds: [], adminAdded: true});
        memoryCategoryService.findCategories.mockResolvedValue([{path: 'work', kinds: [], adminAdded: true}]);

        addCategory(' work ');

        expect(within(await region('Unused')).getByText('work')).toBeDefined();
        expect(memoryCategoryService.addCategory).toHaveBeenCalledWith('work');
        expect(screen.getByLabelText('New category').value).toBe('');
    });

    it.each([400, 409])('shows why a category was refused with %s and adds nothing', async (status) => {
        await renderCategories();
        memoryCategoryService.addCategory.mockRejectedValue(refusal(status, "The category 'tv' already exists"));

        addCategory('tv');

        expect((await screen.findByRole('alert')).textContent).toBe("The category 'tv' already exists");
        expect(screen.getByLabelText('New category').value).toBe('tv');
        expect(memoryCategoryService.findCategories).toHaveBeenCalledTimes(1);
    });

    it('renames a group after saying what moves with it', async () => {
        await renderCategories();
        memoryCategoryService.renameCategory.mockResolvedValue(null);

        fireEvent.click(within(await region('fact')).getByRole('button', {name: 'Rename tv'}));

        const dialog = screen.getByRole('dialog', {name: 'Rename category'});
        expect(dialog.textContent).toContain('everything under it');
        expect(dialog.textContent).toContain('all users');

        fireEvent.change(within(dialog).getByLabelText('New name'), {target: {value: 'television'}});
        fireEvent.click(within(dialog).getByRole('button', {name: 'Rename'}));

        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        expect(memoryCategoryService.renameCategory).toHaveBeenCalledWith('tv', 'television');
        expect(memoryCategoryService.findCategories).toHaveBeenCalledTimes(2);
    });

    it('keeps the dialog open with the reason a rename was refused', async () => {
        await renderCategories();
        memoryCategoryService.renameCategory.mockRejectedValue(refusal(409, 'Merge them instead'));

        fireEvent.click(within(await region('fact')).getByRole('button', {name: 'Rename tv'}));
        fireEvent.change(screen.getByLabelText('New name'), {target: {value: 'media'}});
        fireEvent.click(screen.getByRole('button', {name: 'Rename'}));

        expect((await screen.findByRole('alert')).textContent).toBe('Merge them instead');
        expect(screen.getByRole('dialog')).toBeDefined();
        expect(document.activeElement).toBe(screen.getByLabelText('New name'));
        expect(memoryCategoryService.findCategories).toHaveBeenCalledTimes(1);
    });

    it('merges only after a confirmation that names both and says it is final', async () => {
        await renderCategories();
        memoryCategoryService.mergeCategory.mockResolvedValue(null);

        fireEvent.click(within(await region('fact')).getByRole('button', {name: 'Merge tv'}));

        const dialog = screen.getByRole('dialog', {name: 'Merge category'});
        const confirm = within(dialog).getByRole('button', {name: 'Merge'});
        const target = within(dialog).getByLabelText('Merge into');

        expect(confirm.disabled).toBe(true);
        expect(Array.from(target.options).map((option) => option.value)).toEqual(['', 'media', 'media.films', 'zoo']);

        fireEvent.change(target, {target: {value: 'media'}});

        expect(dialog.textContent).toContain('"tv"');
        expect(dialog.textContent).toContain('"media"');
        expect(dialog.textContent).toContain('cannot be undone');

        fireEvent.click(confirm);

        await waitFor(() => expect(memoryCategoryService.mergeCategory).toHaveBeenCalledWith('tv', 'media'));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });

    it('changes nothing when a dialog is cancelled', async () => {
        await renderCategories();

        fireEvent.click(within(await region('Unused')).getByRole('button', {name: 'Merge zoo'}));
        fireEvent.click(screen.getByRole('button', {name: 'Cancel'}));

        expect(screen.queryByRole('dialog')).toBeNull();
        expect(memoryCategoryService.mergeCategory).not.toHaveBeenCalled();
    });

    it('shows a caller without access why', async () => {
        memoryCategoryService.findCategories.mockRejectedValue(refusal(403));
        render(<MemoryRouter><MemoryCategories/></MemoryRouter>);

        expect((await screen.findByRole('alert')).textContent).toContain("You don't have access to memory administration.");
        expect(screen.queryByLabelText('New category')).toBeNull();
    });

    it('offers a retry when the list cannot be loaded', async () => {
        memoryCategoryService.findCategories.mockRejectedValueOnce(refusal(500)).mockResolvedValue(CATEGORIES);
        render(<MemoryRouter><MemoryCategories/></MemoryRouter>);

        fireEvent.click(await screen.findByRole('button', {name: 'Retry'}));

        expect(await region('fact')).toBeDefined();
        expect(screen.queryByRole('alert')).toBeNull();
    });
});
