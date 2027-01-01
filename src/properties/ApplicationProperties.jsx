const config = {
    apiBaseUri: import.meta.env.VITE_API_BASE_URI,
    uiBaseUri: import.meta.env.VITE_UI_BASE_URI,
};

config.chatsUri = `${config.apiBaseUri}/chats`;
config.chatModelsUri = `${config.chatsUri}/models`;
config.chatGroupsUri = `${config.apiBaseUri}/chatgroups`;
config.streamingChatsUri = `${config.apiBaseUri}/streaming/chats`;
config.usersUri = `${config.apiBaseUri}/users`;
config.ollamaUri = `${config.apiBaseUri}/ollama`;
config.atlassianUri = `${config.apiBaseUri}/atlassian`;
config.googleUri = `${config.apiBaseUri}/google`;
config.githubUri = `${config.apiBaseUri}/github`;
config.documentsUri = `${config.apiBaseUri}/documents`;
config.slashCommandsUri = `${config.apiBaseUri}/slash/commands`;
config.attachmentsUri = `${config.apiBaseUri}/attachments`;
config.imagesUri = `${config.apiBaseUri}/images`;
config.videosUri = `${config.apiBaseUri}/videos`;
config.models3dUri = `${config.apiBaseUri}/3d-models`;
config.gamesUri = `${config.apiBaseUri}/games`;
config.pipelineRunsUri = `${config.apiBaseUri}/pipeline-runs`;
config.mediaSharesUri = `${config.apiBaseUri}/media/shares`;
config.soundsUri = `${config.apiBaseUri}/sounds`;
config.speechUri = `${config.apiBaseUri}/speech`;
config.memoriesUri = `${config.apiBaseUri}/memories`;
config.memoryCategoriesUri = `${config.apiBaseUri}/memory-categories`;
config.addressesUri = `${config.apiBaseUri}/addresses`;
config.pushUri = `${config.apiBaseUri}/push`;
config.llmKeysUri = `${config.apiBaseUri}/llm-keys`;
config.agentDelegationsUri = `${config.apiBaseUri}/agent-delegations`;
config.sharedSessionsUri = `${config.apiBaseUri}/shared-sessions`;
config.userDirectoryUri = `${config.usersUri}/directory`;
config.sharedSessionInvitesUri = `${config.sharedSessionsUri}/invites`;
config.featureFlagsUri = `${config.apiBaseUri}/feature-flags`;
config.authFailureUri = `${config.uiBaseUri}/authFailure`;

export default config;
