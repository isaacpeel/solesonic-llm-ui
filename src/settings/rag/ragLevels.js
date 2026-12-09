import { ROLES } from '../../authorizer/roles.js';
import {levelsForSection, SETTINGS_SECTIONS} from '../settingsSections.js';

export const RAG_LEVELS = [
    {
        level: 'chat',
        scope: 'CHAT',
        label: 'Chat',
        requiresRole: null,
        uploadRequiresChatId: true,
        preferenceKey: 'chatSimilarityThreshold',
        documentsHeading: 'Documents from chats',
        description: "How closely a document must match a question before it's pulled into this conversation's context. Only documents attached to this chat are searched.",
        noChatUploadMessage: 'Open a chat to attach documents to it.'
    },
    {
        level: 'user',
        scope: 'USER',
        label: 'User',
        requiresRole: null,
        uploadRequiresChatId: false,
        preferenceKey: 'userSimilarityThreshold',
        documentsHeading: 'Your documents',
        description: "Applies across every document you've personally uploaded, regardless of which chat you're in.",
        noChatUploadMessage: null
    },
    {
        level: 'global',
        scope: 'GLOBAL',
        label: 'Global',
        requiresRole: ROLES.RAG_ADMIN,
        uploadRequiresChatId: false,
        preferenceKey: 'globalSimilarityThreshold',
        documentsHeading: 'Global documents',
        description: 'Applies to the shared knowledge base every user in the workspace can draw from. Only admins can upload, refresh, or remove documents at this level.',
        noChatUploadMessage: null
    }
];

export const DEFAULT_RAG_LEVEL = 'chat';
export const DEFAULT_ADMIN_RAG_LEVEL = 'global';

export const findRagLevel = (level) => {
    return RAG_LEVELS.find((ragLevel) => ragLevel.level === level) ?? null;
};

export const visibleRagLevels = (hasRole, section = SETTINGS_SECTIONS.USER) => {
    return levelsForSection(RAG_LEVELS, section, (ragLevel) => ragLevel.requiresRole, hasRole);
};
