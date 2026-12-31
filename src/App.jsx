import {createBrowserRouter, Navigate, Outlet} from "react-router";
import {RouterProvider} from "react-router/dom";
import './App.css';
import ChatPage from "./chat/ChatScreen.jsx";
import UserSettings from "./settings/UserSettings.jsx";
import GeneralUserSettings from "./settings/GeneralUserSettings.jsx";
import ConnectionsSettings from "./settings/connections/ConnectionsSettings.jsx";
import RagManagement from "./settings/rag/RagManagement.jsx";
import {DEFAULT_ADMIN_RAG_LEVEL, DEFAULT_RAG_LEVEL} from "./settings/rag/ragLevels.js";
import MediaGallery from "./settings/gallery/MediaGallery.jsx";
import GalleryScreen from "./settings/gallery/GalleryScreen.jsx";
import {DEFAULT_ADMIN_GALLERY_LEVEL} from "./settings/gallery/galleryLevels.js";
import MemoryManagement from "./settings/memory/MemoryManagement.jsx";
import {DEFAULT_ADMIN_MEMORY_LEVEL, DEFAULT_MEMORY_LEVEL} from "./settings/memory/memoryLevels.js";
import SecuritySettings from "./settings/security/SecuritySettings.jsx";
import NotificationSettings from "./settings/notifications/NotificationSettings.jsx";
import InterestOfferScreen from "./interests/InterestOfferScreen.jsx";
import SharedSessionsScreen from "./sharedsessions/SharedSessionsScreen.jsx";
import SharedSessionScreen from "./sharedsessions/SharedSessionScreen.jsx";
import SharedSessionInviteScreen from "./sharedsessions/SharedSessionInviteScreen.jsx";
import SharedMediaScreen from "./mediashare/SharedMediaScreen.jsx";
import InterestSettings from "./settings/interests/InterestSettings.jsx";
import ScheduledActionSettings from "./settings/scheduled/ScheduledActionSettings.jsx";
import ModelAccessSettings from "./settings/modelaccess/ModelAccessSettings.jsx";
import AdminSettings from "./admin/AdminSettings.jsx";
import AdminIndex from "./admin/AdminIndex.jsx";
import {SETTINGS_SECTIONS} from "./settings/settingsSections.js";
import GoogleAuthCallback from "./settings/connections/GoogleAuthCallback.jsx";
import GithubAuthCallback from "./settings/connections/GithubAuthCallback.jsx";
import AtlassianAuthCallback from "./settings/connections/AtlassianAuthCallback.jsx";
import Header from "./common/Header.jsx";
import {SharedDataProvider} from "./context/SharedDataContext.jsx";
import {SpeechPreferencesProvider} from "./context/SpeechPreferencesContext.jsx";
import {FeatureFlagsProvider} from "./context/FeatureFlagsContext.jsx";
import {ChatTurnProvider} from "./context/ChatTurnContext.jsx";
import AuthenticationWrapper from "./authorizer/AuthenticationWrapper.jsx";
import PushSubscriptionSync from "./push/PushSubscriptionSync.jsx";
import usePushNavigation from "./push/usePushNavigation.js";
import ReloadOnNewBuild from "./update/ReloadOnNewBuild.jsx";
import ConnectionBanner from "./connection/ConnectionBanner.jsx";

const Layout = () => (
    <div>
        <Header/>
        <div className="app-layout-content">
            <Outlet/>
        </div>
    </div>
);

/*
 * Exported for the test that pins the one property this whole arrangement rests on: the index
 * route and `chat/:chatId` render the same element at the same depth, so React reconciles rather
 * than remounts when a new chat rewrites the url mid-stream. Wrapping either one on its own would
 * break that silently — the first answer of every new chat would die halfway through.
 */
export const routes = [
    {
        path: "/",
        element: <Layout/>,
        children: [
            {index: true, element: <ChatPage/>},
            {path: "chat/:chatId", element: <ChatPage/>},
            {path: "interests/offers/:offerId", element: <InterestOfferScreen/>},
            {path: "gallery", element: <GalleryScreen/>},
            {path: "shared-sessions", element: <SharedSessionsScreen/>},
            {path: "shared-sessions/invites/:inviteId", element: <SharedSessionInviteScreen/>},
            {path: "shared-sessions/:sessionId", element: <SharedSessionScreen/>},
            {path: "shared/media/:shareId", element: <SharedMediaScreen/>},
            {
                path: "settings",
                element: <UserSettings/>,
                children: [
                    {index: true, element: <Navigate to="general" replace/>},
                    {path: "general", element: <GeneralUserSettings/>},
                    {path: "security", element: <SecuritySettings/>},
                    {path: "notifications", element: <NotificationSettings/>},
                    {path: "connections", element: <ConnectionsSettings/>},
                    {path: "rag", element: <Navigate to={DEFAULT_RAG_LEVEL} replace/>},
                    {path: "rag/:level", element: <RagManagement/>},
                    {path: "memory", element: <Navigate to={DEFAULT_MEMORY_LEVEL} replace/>},
                    {path: "memory/:level", element: <MemoryManagement/>},
                    {path: "interests", element: <InterestSettings/>},
                    {path: "scheduled", element: <ScheduledActionSettings/>},
                ]
            },
            {
                path: "admin",
                element: <AdminSettings/>,
                children: [
                    {index: true, element: <AdminIndex/>},
                    {path: "model-access", element: <ModelAccessSettings/>},
                    {path: "rag", element: <Navigate to={DEFAULT_ADMIN_RAG_LEVEL} replace/>},
                    {path: "rag/:level", element: <RagManagement section={SETTINGS_SECTIONS.ADMIN}/>},
                    {path: "gallery", element: <Navigate to={DEFAULT_ADMIN_GALLERY_LEVEL} replace/>},
                    {path: "gallery/:level", element: <MediaGallery section={SETTINGS_SECTIONS.ADMIN}/>},
                    {path: "memory", element: <Navigate to={DEFAULT_ADMIN_MEMORY_LEVEL} replace/>},
                    {path: "memory/:level", element: <MemoryManagement section={SETTINGS_SECTIONS.ADMIN}/>},
                ]
            },
            {path: "google/auth/callback", element: <GoogleAuthCallback/>},
            {path: "github/auth/callback", element: <GithubAuthCallback/>},
            {path: "atlassian/auth/callback", element: <AtlassianAuthCallback/>},
        ]
    }
];

const router = createBrowserRouter(routes);

const navigateToPushTarget = (url) => router.navigate(url);

const App = () => {
    usePushNavigation(navigateToPushTarget);

    return (
        <AuthenticationWrapper>
            <PushSubscriptionSync/>
            <SharedDataProvider>
                <SpeechPreferencesProvider>
                    <FeatureFlagsProvider>
                        <ChatTurnProvider>
                            <ReloadOnNewBuild/>
                            <ConnectionBanner/>
                            <RouterProvider router={router}/>
                        </ChatTurnProvider>
                    </FeatureFlagsProvider>
                </SpeechPreferencesProvider>
            </SharedDataProvider>
        </AuthenticationWrapper>
    );
};
export default App;
