import {describe, it, expect, vi, beforeEach, afterEach} from 'vitest';
import {render, act} from '@testing-library/react';
import {useEffect} from 'react';

/*
 * The two chat routes are the subject, so ChatScreen stands in as a probe that counts its own
 * mounts. Everything else App.jsx pulls in is stubbed: this test is about the shape of the route
 * tree, and the real components drag in Keycloak, the api client and the whole settings surface.
 */
let chatPageMountCount = 0;

vi.mock('../src/chat/ChatScreen.jsx', () => ({
    default: () => {
        useEffect(() => {
            chatPageMountCount += 1;
        }, []);

        return <div data-testid="chat-page"/>;
    },
}));

vi.mock('../src/common/Header.jsx', () => ({default: () => <div data-testid="header"/>}));
vi.mock('../src/settings/UserSettings.jsx', async () => {
    const {Outlet} = await import('react-router');

    return {default: () => <Outlet/>};
});
vi.mock('../src/settings/GeneralUserSettings.jsx', () => ({default: () => <div data-testid="general-settings"/>}));
vi.mock('../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: vi.fn(() => ({hasRole: () => false, hasGroup: () => false, keycloak: {tokenParsed: {sub: 'user-1'}}})),
}));
vi.mock('../src/service/LlmKeyService.js', async (importOriginal) => ({
    ...(await importOriginal()),
    default: {findKeys: vi.fn().mockResolvedValue({content: [], page: {totalPages: 0}})},
}));
vi.mock('../src/settings/connections/ConnectionsSettings.jsx', () => ({default: () => <div/>}));
vi.mock('../src/settings/rag/RagManagement.jsx', () => ({default: () => <div/>}));
vi.mock('../src/settings/gallery/MediaGallery.jsx', () => ({default: () => <div/>}));
vi.mock('../src/settings/memory/MemoryManagement.jsx', () => ({default: () => <div data-testid="memory-management"/>}));
vi.mock('../src/settings/notifications/NotificationSettings.jsx', () => ({default: () => <div data-testid="notification-settings"/>}));
vi.mock('../src/interests/InterestOfferScreen.jsx', () => ({default: () => <div data-testid="interest-offer-screen"/>}));
vi.mock('../src/settings/interests/InterestSettings.jsx', () => ({default: () => <div data-testid="interest-settings"/>}));
vi.mock('../src/settings/connections/GoogleAuthCallback.jsx', () => ({default: () => <div/>}));
vi.mock('../src/settings/connections/AtlassianAuthCallback.jsx', () => ({default: () => <div/>}));
vi.mock('../src/context/SharedDataContext.jsx', () => ({
    SharedDataProvider: ({children}) => <>{children}</>,
    SharedDataContext: {},
}));
vi.mock('../src/authorizer/AuthenticationWrapper.jsx', () => ({
    default: ({children}) => <>{children}</>,
}));
vi.mock('../src/App.css', () => ({}));

import {createMemoryRouter, RouterProvider} from 'react-router';
import {routes} from '../src/App.jsx';

describe('App routes', () => {
    beforeEach(() => {
        chatPageMountCount = 0;
    });

    afterEach(() => {
        vi.clearAllMocks();
    });

    it('renders the chat screen at both the index route and a chat url', () => {
        const indexRouter = createMemoryRouter(routes, {initialEntries: ['/']});
        const {getByTestId, unmount} = render(<RouterProvider router={indexRouter}/>);

        expect(getByTestId('chat-page')).not.toBeNull();

        unmount();

        const chatRouter = createMemoryRouter(routes, {initialEntries: ['/chat/chat-a']});
        const {getByTestId: getByTestIdOnChatUrl} = render(<RouterProvider router={chatRouter}/>);

        expect(getByTestIdOnChatUrl('chat-page')).not.toBeNull();
    });

    /*
     * The load-bearing one. A new chat rewrites the url from `/` to `/chat/{id}` milliseconds
     * into its first stream, so a remount here would throw away the AbortController, the
     * streaming placeholder and every token accumulated so far — the answer would die halfway
     * through, every time, while continuing an existing chat carried on working.
     */
    it('keeps the chat screen mounted across the index-to-chat url transition', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/']});

        render(<RouterProvider router={router}/>);

        expect(chatPageMountCount).toBe(1);

        await act(async () => {
            await router.navigate('/chat/chat-a', {replace: true});
        });

        expect(router.state.location.pathname).toBe('/chat/chat-a');
        expect(chatPageMountCount).toBe(1);
    });

    it('keeps it mounted going back the other way too', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/chat/chat-a']});

        render(<RouterProvider router={router}/>);

        expect(chatPageMountCount).toBe(1);

        await act(async () => {
            await router.navigate('/');
        });

        expect(chatPageMountCount).toBe(1);
    });

    /*
     * Guards the mechanism rather than the symptom: reconciliation only holds while the two are
     * the same element type at the same depth. A layout or error boundary added around one of
     * them would keep both tests above passing in isolation but reintroduce the remount.
     */
    it('declares both chat routes as siblings rendering one element type', () => {
        const layoutChildren = routes[0].children;
        const indexRoute = layoutChildren.find((route) => route.index);
        const chatUrlRoute = layoutChildren.find((route) => route.path === 'chat/:chatId');

        expect(indexRoute).toBeDefined();
        expect(chatUrlRoute).toBeDefined();
        expect(chatUrlRoute.element.type).toBe(indexRoute.element.type);
    });

    it('redirects the memory settings root to the own-memories level', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/settings/memory']});

        const {findByTestId} = render(<RouterProvider router={router}/>);

        expect(await findByTestId('memory-management')).not.toBeNull();
        expect(router.state.location.pathname).toBe('/settings/memory/mine');
    });

    it('renders the notification settings under settings', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/settings/notifications']});

        const {findByTestId} = render(<RouterProvider router={router}/>);

        expect(await findByTestId('notification-settings')).not.toBeNull();
    });

    it('renders the offer screen as a sibling of the chat routes', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/interests/offers/offer-1?intent=accept']});

        const {findByTestId} = render(<RouterProvider router={router}/>);

        expect(await findByTestId('interest-offer-screen')).not.toBeNull();
        expect(routes[0].children.some((route) => route.path === 'interests/offers/:offerId')).toBe(true);
        expect(chatPageMountCount).toBe(0);
    });

    it('declares the model access route under admin, not settings', () => {
        const settingsRoute = routes[0].children.find((route) => route.path === 'settings');
        const adminRoute = routes[0].children.find((route) => route.path === 'admin');

        expect(settingsRoute.children.some((route) => route.path === 'model-access')).toBe(false);
        expect(adminRoute.children.some((route) => route.path === 'model-access')).toBe(true);
    });

    it('keeps a non-admin out of the admin section', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/admin/model-access']});

        const {findByTestId} = render(<RouterProvider router={router}/>);

        expect(await findByTestId('general-settings')).not.toBeNull();
        expect(router.state.location.pathname).toBe('/settings/general');
    });

    it('renders the interest settings under settings', async () => {
        const router = createMemoryRouter(routes, {initialEntries: ['/settings/interests']});

        const {findByTestId} = render(<RouterProvider router={router}/>);

        expect(await findByTestId('interest-settings')).not.toBeNull();
    });
});
