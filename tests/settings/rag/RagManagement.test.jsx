import {render, waitFor, fireEvent, screen, act} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router';
import {describe, it, vi, expect, beforeEach} from 'vitest';

import RagManagement from '../../../src/settings/rag/RagManagement.jsx';
import {useKeycloak} from '../../../src/providers/KeycloakProvider.jsx';
import {useSharedData} from '../../../src/context/useSharedData.jsx';

vi.mock('../../../src/service/DocumentService.js', () => ({
    default: {
        findIngestedDocuments: vi.fn(),
        uploadDocument: vi.fn(),
        deleteIngestedDocument: vi.fn(),
        refreshIngestedDocument: vi.fn(),
        promoteDocument: vi.fn(),
        processDocumentQueue: vi.fn(),
    },
}));

vi.mock('../../../src/service/UserPreferencesService.js', () => ({
    default: {
        get: vi.fn(),
        update: vi.fn(),
    },
}));

vi.mock('../../../src/service/AuthService.js', () => ({
    default: {
        getAccessToken: vi.fn().mockResolvedValue('mock-token'),
        getUserId: vi.fn().mockResolvedValue('user-7'),
    },
}));

vi.mock('../../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: vi.fn(),
}));

vi.mock('../../../src/context/useSharedData.jsx', () => ({
    useSharedData: vi.fn(),
}));

import documentService from '../../../src/service/DocumentService.js';
import userPreferencesService from '../../../src/service/UserPreferencesService.js';

const RAG_ADMIN = 'rag-admin';

// A disconnected observer must stop firing, so that unmounting the sentinel really does stop
// paging. A no-op disconnect would let a stale callback keep requesting pages.
let liveObservers = new Set();

class FakeIntersectionObserver {
    constructor(callback) {
        this.callback = callback;
    }

    observe() {
        liveObservers.add(this);
    }

    unobserve() {
        liveObservers.delete(this);
    }

    disconnect() {
        liveObservers.delete(this);
    }
}

vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver);

const fireSentinel = async () => {
    await act(async () => {
        liveObservers.forEach((observer) => observer.callback([{isIntersecting: true}]));
    });
};

const scrollToSentinel = async () => {
    await waitFor(() => expect(liveObservers.size).toBeGreaterThan(0));
    await fireSentinel();
};

const pagedDocuments = (content, {number = 0, totalPages = 1} = {}) => ({
    content,
    page: {size: 20, number, totalElements: content.length, totalPages},
});

const deferred = () => {
    let resolveDeferred;
    const promise = new Promise((resolve) => {
        resolveDeferred = resolve;
    });

    return {promise, resolve: resolveDeferred};
};

function asUser({roles = [], chatId = 'chat-1'} = {}) {
    useKeycloak.mockReturnValue({hasRole: (role) => roles.includes(role)});
    useSharedData.mockReturnValue({chatId});
}

function renderRag(level, {admin = level === 'global'} = {}) {
    return render(
        <MemoryRouter initialEntries={[admin ? `/admin/rag/${level}` : `/settings/rag/${level}`]}>
            <Routes>
                <Route path="/settings/rag/:level" element={<RagManagement/>}/>
                <Route path="/admin/rag/:level" element={<RagManagement section="admin"/>}/>
            </Routes>
        </MemoryRouter>
    );
}

const tabLabels = () => Array.from(document.querySelectorAll('.rag-tab'))
    .map((tab) => tab.textContent.trim());

const documentRows = () => Array.from(document.querySelectorAll('.rag-file-processing-row-filename'))
    .map((row) => row.textContent.trim());

beforeEach(() => {
    liveObservers = new Set();
});

describe('RagManagement level tabs', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
        documentService.uploadDocument.mockResolvedValue(undefined);
        userPreferencesService.get.mockResolvedValue({});
        userPreferencesService.update.mockResolvedValue({});
    });

    it('shows only Chat and User to a non-admin', async () => {
        asUser({roles: []});

        renderRag('user');

        await waitFor(() => expect(tabLabels()).toEqual(['Chat', 'User']));
    });

    it('keeps the Global tab out of settings, even for a rag-admin', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('user');

        await waitFor(() => expect(tabLabels()).toEqual(['Chat', 'User']));
    });

    it('shows the admin section the global level alone, without tabs', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('global');

        await waitFor(() => expect(screen.getByText('Global documents')).toBeDefined());
        expect(tabLabels()).toEqual([]);
    });

    it('renders nothing on the global level for a non-admin', async () => {
        asUser({roles: []});

        const {container} = renderRag('global');

        await waitFor(() => expect(container.innerHTML).toBe(''));
    });

    it('redirects an unknown level to the default level', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('nonsense');

        await waitFor(() => {
            expect(screen.getByText('Documents from chats')).toBeDefined();
        });
    });
});

describe('RagManagement document scoping', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
        documentService.uploadDocument.mockResolvedValue(undefined);
        documentService.deleteIngestedDocument.mockResolvedValue(null);
        documentService.refreshIngestedDocument.mockResolvedValue(null);
        userPreferencesService.get.mockResolvedValue({});
        userPreferencesService.update.mockResolvedValue({});
    });

    it('requests the USER collection on the user level', async () => {
        asUser({roles: []});

        renderRag('user');

        await waitFor(() => {
            expect(documentService.findIngestedDocuments).toHaveBeenCalledWith('USER', {chatId: null}, 0, 20);
        });
    });

    it('requests the GLOBAL collection on the global level', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('global');

        await waitFor(() => {
            expect(documentService.findIngestedDocuments).toHaveBeenCalledWith('GLOBAL', {chatId: null}, 0, 20);
        });
    });

    it('lists every chat document, not only the active chat\'s', async () => {
        asUser({roles: [], chatId: 'chat-42'});

        renderRag('chat');

        await waitFor(() => {
            expect(documentService.findIngestedDocuments).toHaveBeenCalledWith('CHAT', {chatId: null}, 0, 20);
        });
    });

    it('lists chat documents and offers their actions when there is no active chat', async () => {
        asUser({roles: [], chatId: null});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        const {container} = renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Delete guide.pdf')).toBeDefined());

        expect(documentService.findIngestedDocuments).toHaveBeenCalledWith('CHAT', {chatId: null}, 0, 20);
        expect(screen.getByLabelText('Promote guide.pdf to your documents')).toBeDefined();
        expect(screen.getByLabelText('Refresh guide.pdf')).toBeDefined();
        expect(screen.getByText('Open a chat to attach documents to it.')).toBeDefined();
        expect(screen.queryByLabelText('Add document')).toBeNull();
        expect(container.querySelector('#fileInput')).toBeNull();
    });

    it('ignores a file dropped on the chat level when there is no active chat', async () => {
        asUser({roles: [], chatId: null});

        const {container} = renderRag('chat');

        await waitFor(() => expect(screen.getByText('No documents yet.')).toBeDefined());

        const mockFile = new File(['content'], 'report.pdf', {type: 'application/pdf'});
        fireEvent.drop(container.querySelector('.rag-upload-empty-hint').parentElement, {dataTransfer: {files: [mockFile]}});

        expect(documentService.uploadDocument).not.toHaveBeenCalled();
    });

    it('uploads a chat document to the active chat', async () => {
        asUser({roles: [], chatId: 'chat-42'});

        const {container} = renderRag('chat');

        await waitFor(() => expect(container.querySelector('#fileInput')).not.toBeNull());

        const mockFile = new File(['content'], 'report.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => {
            expect(documentService.uploadDocument).toHaveBeenCalledWith(expect.anything(), 'CHAT', {chatId: 'chat-42'});
        });
    });

    it('uploads to the collection for the active scope', async () => {
        asUser({roles: []});

        const {container} = renderRag('user');

        await waitFor(() => expect(container.querySelector('#fileInput')).not.toBeNull());

        const mockFile = new File(['content'], 'report.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => {
            expect(documentService.uploadDocument).toHaveBeenCalledWith(
                expect.anything(),
                'USER',
                {chatId: null},
            );
        });
    });

    it('deletes within the collection for the active scope', async () => {
        asUser({roles: [], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Delete guide.pdf')).toBeDefined());

        fireEvent.click(screen.getByLabelText('Delete guide.pdf'));

        await waitFor(() => {
            expect(documentService.deleteIngestedDocument).toHaveBeenCalledWith('doc-1', 'CHAT');
        });
    });

    it('refreshes within the collection for the active scope', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('user');

        await waitFor(() => expect(screen.getByLabelText('Refresh guide.pdf')).toBeDefined());

        fireEvent.click(screen.getByLabelText('Refresh guide.pdf'));

        await waitFor(() => {
            expect(documentService.refreshIngestedDocument).toHaveBeenCalledWith('doc-1', 'USER');
        });
    });
});

describe('RagManagement load failures', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
    });

    it('still reports other failures with their detail', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockRejectedValue(new Error('network down'));

        renderRag('user');

        await waitFor(() => {
            expect(screen.getByText(/network down/)).toBeDefined();
        });
    });
});

describe('RagManagement infinite scrolling', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
    });

    it('appends the next page when the sentinel comes into view', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockImplementation(async (scope, identifiers, page) => {
            if (page === 0) {
                return pagedDocuments(
                    [{id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'}],
                    {number: 0, totalPages: 2},
                );
            }

            return pagedDocuments(
                [{id: 'doc-2', fileName: 'manual.pdf', documentStatus: 'COMPLETED'}],
                {number: 1, totalPages: 2},
            );
        });

        renderRag('user');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());

        await scrollToSentinel();

        await waitFor(() => expect(screen.getByText('manual.pdf')).toBeDefined());

        expect(documentService.findIngestedDocuments).toHaveBeenCalledWith('USER', {chatId: null}, 1, 20);
        expect(documentRows()).toEqual(['guide.pdf', 'manual.pdf']);
    });

    it('renders no sentinel once the last page is loaded', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments(
            [{id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'}],
            {number: 0, totalPages: 1},
        ));

        const {container} = renderRag('user');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());

        expect(container.querySelector('.rag-file-processing-sentinel')).toBeNull();
    });

    it('stops requesting further pages once every page is loaded', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockImplementation(async (scope, identifiers, page) => pagedDocuments(
            [{id: `doc-${page}`, fileName: `page-${page}.pdf`, documentStatus: 'COMPLETED'}],
            {number: page, totalPages: 2},
        ));

        renderRag('user');

        await waitFor(() => expect(screen.getByText('page-0.pdf')).toBeDefined());

        await scrollToSentinel();

        await waitFor(() => expect(screen.getByText('page-1.pdf')).toBeDefined());

        const callCountAfterLastPage = documentService.findIngestedDocuments.mock.calls.length;

        await fireSentinel();

        expect(documentService.findIngestedDocuments.mock.calls.length).toBe(callCountAfterLastPage);
    });

    it('drops a response that arrives after the level has changed', async () => {
        asUser({roles: [], chatId: 'chat-42'});

        const pendingUserPage = deferred();
        documentService.findIngestedDocuments.mockImplementation(async (scope) => {
            if (scope === 'USER') {
                return pendingUserPage.promise;
            }

            return pagedDocuments([{id: 'doc-2', fileName: 'theirs.pdf', documentStatus: 'COMPLETED'}]);
        });

        renderRag('user');

        await waitFor(() => expect(documentService.findIngestedDocuments).toHaveBeenCalled());

        fireEvent.click(screen.getByText('Chat'));

        await waitFor(() => expect(documentRows()).toEqual(['theirs.pdf']));

        await act(async () => {
            pendingUserPage.resolve(pagedDocuments([
                {id: 'doc-1', fileName: 'mine.pdf', documentStatus: 'COMPLETED'},
            ]));
        });

        expect(documentRows()).toEqual(['theirs.pdf']);
        expect(screen.queryByText('mine.pdf')).toBeNull();
    });

    it('survives unmounting while a page is still in flight', async () => {
        asUser({roles: []});

        const pendingPage = deferred();
        documentService.findIngestedDocuments.mockReturnValue(pendingPage.promise);

        const {unmount} = renderRag('user');

        await waitFor(() => expect(documentService.findIngestedDocuments).toHaveBeenCalled());

        unmount();

        await act(async () => {
            pendingPage.resolve(pagedDocuments([
                {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
            ]));
        });

        expect(documentRows()).toEqual([]);
    });

    it('starts over when the level changes', async () => {
        asUser({roles: [], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockImplementation(async (scope) => {
            if (scope === 'USER') {
                return pagedDocuments([{id: 'doc-1', fileName: 'mine.pdf', documentStatus: 'COMPLETED'}]);
            }

            return pagedDocuments([{id: 'doc-2', fileName: 'theirs.pdf', documentStatus: 'COMPLETED'}]);
        });

        renderRag('user');

        await waitFor(() => expect(documentRows()).toEqual(['mine.pdf']));

        fireEvent.click(screen.getByText('Chat'));

        await waitFor(() => expect(documentRows()).toEqual(['theirs.pdf']));
    });
});

describe('RagManagement first page refresh', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
        documentService.refreshIngestedDocument.mockResolvedValue(null);
    });

    it('updates a status in place rather than duplicating the row', async () => {
        asUser({roles: []});

        let documentStatus = 'QUEUED';
        documentService.findIngestedDocuments.mockImplementation(async () => pagedDocuments(
            [{id: 'doc-1', fileName: 'guide.pdf', documentStatus}],
        ));

        renderRag('user');

        await waitFor(() => expect(screen.getByText('QUEUED')).toBeDefined());

        documentStatus = 'COMPLETED';
        fireEvent.click(screen.getByLabelText('Refresh guide.pdf'));

        await waitFor(() => expect(screen.getByText('COMPLETED')).toBeDefined());

        expect(documentRows()).toEqual(['guide.pdf']);
    });

    it('prepends a newly ingested document without dropping the scrolled-in pages', async () => {
        asUser({roles: []});

        let firstPage = [{id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'}];
        documentService.findIngestedDocuments.mockImplementation(async (scope, identifiers, page) => {
            if (page === 0) {
                return pagedDocuments(firstPage, {number: 0, totalPages: 2});
            }

            return pagedDocuments(
                [{id: 'doc-9', fileName: 'archive.pdf', documentStatus: 'COMPLETED'}],
                {number: 1, totalPages: 2},
            );
        });
        documentService.uploadDocument.mockResolvedValue(undefined);

        const {container} = renderRag('user');

        await waitFor(() => expect(documentRows()).toEqual(['guide.pdf']));

        await scrollToSentinel();

        await waitFor(() => expect(documentRows()).toEqual(['guide.pdf', 'archive.pdf']));

        firstPage = [
            {id: 'doc-2', fileName: 'fresh.pdf', documentStatus: 'QUEUED'},
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ];

        const mockFile = new File(['content'], 'fresh.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => expect(documentRows()).toEqual(['fresh.pdf', 'guide.pdf', 'archive.pdf']));
    });

    it('clears a stale load error once a later load succeeds', async () => {
        asUser({roles: []});

        documentService.uploadDocument.mockResolvedValue(undefined);
        documentService.findIngestedDocuments.mockRejectedValueOnce(new Error('network down'));
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        const {container} = renderRag('user');

        await waitFor(() => expect(screen.getByText(/network down/)).toBeDefined());

        const mockFile = new File(['content'], 'guide.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => expect(screen.queryByText(/network down/)).toBeNull());

        expect(documentRows()).toEqual(['guide.pdf']);
    });
});

describe('RagManagement upload failures', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
    });

    it('reports a rejected upload instead of claiming success', async () => {
        asUser({roles: []});

        const rejection = new Error('403: POST - /users/user-7/documents Forbidden');
        rejection.status = 403;
        documentService.uploadDocument.mockRejectedValue(rejection);

        const {container} = renderRag('user');

        await waitFor(() => expect(container.querySelector('#fileInput')).not.toBeNull());

        const mockFile = new File(['content'], 'report.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => expect(screen.getByText(/Error uploading file/)).toBeDefined());

        expect(screen.queryByText(/uploaded successfully/)).toBeNull();
    });
});

describe('RagManagement queue control', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
        userPreferencesService.get.mockResolvedValue({});
    });

    it('is hidden from a non-admin on the user level', async () => {
        asUser({roles: []});

        renderRag('user');

        await waitFor(() => expect(screen.getByText('Your documents')).toBeDefined());
        expect(screen.queryByLabelText('Process document queue')).toBeNull();
    });

    it('is hidden from an admin outside the global level', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('user');

        await waitFor(() => expect(screen.getByText('Your documents')).toBeDefined());
        expect(screen.queryByLabelText('Process document queue')).toBeNull();
    });

    it('is shown to an admin on the global level', async () => {
        asUser({roles: [RAG_ADMIN]});

        renderRag('global');

        await waitFor(() => expect(screen.getByLabelText('Process document queue')).toBeDefined());
    });
});

describe('RagManagement threshold', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
        userPreferencesService.update.mockResolvedValue({});
    });

    it('loads the threshold for the active level', async () => {
        asUser({roles: []});
        userPreferencesService.get.mockResolvedValue({userSimilarityThreshold: 0.42});

        renderRag('user');

        await waitFor(() => {
            expect(document.querySelector('#similarityThreshold').value).toBe('0.42');
        });
    });

    it('sends the full preferences with the updated field for the active level', async () => {
        asUser({roles: []});
        userPreferencesService.get.mockResolvedValue({userSimilarityThreshold: 0.5});

        renderRag('user');

        await waitFor(() => expect(document.querySelector('#similarityThreshold')).not.toBeNull());

        fireEvent.change(document.querySelector('#similarityThreshold'), {target: {value: '0.8'}});
        fireEvent.submit(document.querySelector('.rag-threshold-form'));

        await waitFor(() => {
            expect(userPreferencesService.update).toHaveBeenCalledWith({userSimilarityThreshold: 0.8});
        });
    });
});

describe('RagManagement uploads and listing', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([]));
        documentService.uploadDocument.mockResolvedValue(undefined);
        userPreferencesService.get.mockResolvedValue({});
        asUser({roles: []});
    });

    it('renders the file upload control', async () => {
        const {container} = renderRag('user');

        await waitFor(() => {
            expect(container.querySelector('.rag-add-file-button')).not.toBeNull();
            expect(container.querySelector('#fileInput')).not.toBeNull();
        });
    });

    it('disables the add button while an upload is in flight', async () => {
        const pendingUpload = deferred();
        documentService.uploadDocument.mockReturnValue(pendingUpload.promise);

        const {container} = renderRag('user');

        await waitFor(() => expect(container.querySelector('#fileInput')).not.toBeNull());

        const mockFile = new File(['content'], 'document.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => expect(container.querySelector('.rag-add-file-button').disabled).toBe(true));

        await act(async () => {
            pendingUpload.resolve(undefined);
        });

        await waitFor(() => expect(container.querySelector('.rag-add-file-button').disabled).toBe(false));
    });

    it('successful upload shows confirmation message', async () => {
        const {container} = renderRag('user');

        await waitFor(() => expect(container.querySelector('#fileInput')).not.toBeNull());

        const mockFile = new File(['content'], 'report.pdf', {type: 'application/pdf'});
        fireEvent.change(container.querySelector('#fileInput'), {target: {files: [mockFile]}});

        await waitFor(() => {
            expect(screen.getByText('report.pdf uploaded successfully!')).toBeDefined();
        });
    });

    it('renders the content of a paged listing', async () => {
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
            {id: 'doc-2', fileName: 'manual.pdf', documentStatus: 'IN_PROGRESS'},
        ]));

        renderRag('user');

        await waitFor(() => {
            expect(screen.getByText('guide.pdf')).toBeDefined();
            expect(screen.getByText('manual.pdf')).toBeDefined();
            expect(screen.getByText('COMPLETED')).toBeDefined();
        });
    });
});

describe('RagManagement promotion', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        userPreferencesService.get.mockResolvedValue({});
        documentService.promoteDocument.mockResolvedValue(null);
    });

    it('offers promote-to-user but not promote-to-global to a non-admin on the chat tab', async () => {
        asUser({roles: [], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to your documents')).toBeDefined());
        expect(screen.queryByLabelText('Promote guide.pdf to global documents')).toBeNull();
    });

    it('offers both promote actions to a rag-admin on the chat tab', async () => {
        asUser({roles: [RAG_ADMIN], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to your documents')).toBeDefined());
        expect(screen.getByLabelText('Promote guide.pdf to global documents')).toBeDefined();
    });

    it('never offers promote-to-user outside the chat tab', async () => {
        asUser({roles: [RAG_ADMIN]});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('user');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());
        expect(screen.queryByLabelText('Promote guide.pdf to your documents')).toBeNull();
    });

    it('never offers any promotion on the global tab', async () => {
        asUser({roles: [RAG_ADMIN]});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('global');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());
        expect(screen.queryByLabelText('Promote guide.pdf to your documents')).toBeNull();
        expect(screen.queryByLabelText('Promote guide.pdf to global documents')).toBeNull();
    });

    it('offers promote-to-global to a rag-admin on the user tab', async () => {
        asUser({roles: [RAG_ADMIN]});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('user');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to global documents')).toBeDefined());
    });

    it('does not offer promote-to-global on the user tab to a non-admin', async () => {
        asUser({roles: []});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('user');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());
        expect(screen.queryByLabelText('Promote guide.pdf to global documents')).toBeNull();
    });

    it('never offers promotion for a document still processing', async () => {
        asUser({roles: [RAG_ADMIN], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'IN_PROGRESS'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByText('guide.pdf')).toBeDefined());
        expect(screen.queryByLabelText('Promote guide.pdf to your documents')).toBeNull();
    });

    it('promotes to the caller\'s own collection and drops the row from the chat tab', async () => {
        asUser({roles: [], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to your documents')).toBeDefined());
        fireEvent.click(screen.getByLabelText('Promote guide.pdf to your documents'));

        await waitFor(() => {
            expect(documentService.promoteDocument).toHaveBeenCalledWith('doc-1', 'CHAT', 'user');
        });
        await waitFor(() => expect(screen.queryByText('guide.pdf')).toBeNull());
        expect(screen.getByText('Document promoted to your collection.')).toBeDefined();
    });

    it('promotes to the global collection as a rag-admin from the chat tab', async () => {
        asUser({roles: [RAG_ADMIN], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to global documents')).toBeDefined());
        fireEvent.click(screen.getByLabelText('Promote guide.pdf to global documents'));

        await waitFor(() => {
            expect(documentService.promoteDocument).toHaveBeenCalledWith('doc-1', 'CHAT', 'global');
        });
        expect(screen.getByText('Document promoted to the global collection.')).toBeDefined();
    });

    it('promotes to the global collection as a rag-admin from the user tab', async () => {
        asUser({roles: [RAG_ADMIN]});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));

        renderRag('user');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to global documents')).toBeDefined());
        fireEvent.click(screen.getByLabelText('Promote guide.pdf to global documents'));

        await waitFor(() => {
            expect(documentService.promoteDocument).toHaveBeenCalledWith('doc-1', 'USER', 'global');
        });
        expect(screen.getByText('Document promoted to the global collection.')).toBeDefined();
    });

    it('reports a naming conflict distinctly for a global promotion', async () => {
        asUser({roles: [RAG_ADMIN], chatId: 'chat-42'});
        documentService.findIngestedDocuments.mockResolvedValue(pagedDocuments([
            {id: 'doc-1', fileName: 'guide.pdf', documentStatus: 'COMPLETED'},
        ]));
        const conflict = new Error('409: POST - /chats/documents/doc-1/promote/global Conflict');
        conflict.status = 409;
        documentService.promoteDocument.mockRejectedValue(conflict);

        renderRag('chat');

        await waitFor(() => expect(screen.getByLabelText('Promote guide.pdf to global documents')).toBeDefined());
        fireEvent.click(screen.getByLabelText('Promote guide.pdf to global documents'));

        await waitFor(() => {
            expect(screen.getByText('A global document with this name already exists. Rename the file and try again.')).toBeDefined();
        });
        expect(screen.getByText('guide.pdf')).toBeDefined();
    });
});
