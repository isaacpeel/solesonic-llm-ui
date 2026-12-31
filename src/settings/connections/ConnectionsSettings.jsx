import {useCallback, useEffect, useState} from 'react';
import {ArrowsRightLeftIcon, CheckCircleIcon, ExclamationTriangleIcon} from '@heroicons/react/24/solid';
import {SiAtlassian, SiGithub, SiGoogle} from 'react-icons/si';
import {toast} from 'react-toastify';
import log from 'loglevel';

import atlassianAuthService from '../../service/AtlassianAuthService.js';
import githubAuthService from '../../service/GithubAuthService.js';
import googleAuthService from '../../service/GoogleAuthService.js';
import userPreferencesService from '../../service/UserPreferencesService.js';
import ConnectedAgents from './ConnectedAgents.jsx';
import './ConnectionsSettings.css';

const GOOGLE_RECONNECT_MESSAGE = 'Google access is no longer valid. Reconnect your Google account.';
const GITHUB_RECONNECT_MESSAGE = 'GitHub access is no longer valid. Reconnect your GitHub account.';

const CONNECTION_PROVIDERS = [
    {
        id: 'atlassian',
        name: 'Atlassian',
        Icon: SiAtlassian,
        badgeColor: '#0052CC',
        authService: atlassianAuthService,
        supportsRevoke: false
    },
    {
        id: 'google',
        name: 'Google',
        Icon: SiGoogle,
        badgeColor: '#EA4335',
        authService: googleAuthService,
        supportsRevoke: true,
        disconnectWarning: 'Disconnecting revokes access at Google and removes the stored token. Anything using '
            + 'Gmail, Calendar or Tasks on your behalf will stop working until you connect again.'
    },
    {
        id: 'github',
        name: 'GitHub',
        Icon: SiGithub,
        badgeColor: '#24292F',
        authService: githubAuthService,
        linkOnConnect: true,
        supportsRevoke: true,
        disconnectWarning: 'Disconnecting revokes access at GitHub and removes the stored token. Anything using '
            + 'GitHub on your behalf will stop working until you connect again.'
    }
];

const ConnectionCard = ({provider, connected, canConnect, accountLabel, message, onConnect, onDisconnect}) => {
    const {name, Icon, badgeColor, supportsRevoke} = provider;

    return (
        <div className="connections-card">
            <div className="connections-badge" style={{backgroundColor: badgeColor}}>
                <Icon size={20} color="#ffffff"/>
            </div>

            <div className="connections-body">
                <div className="connections-name">{name}</div>

                {connected && (
                    <span className="connections-status connections-status-connected">
                        <CheckCircleIcon className="connections-status-icon"/>
                        Connected
                    </span>
                )}

                {!connected && connected !== null && (
                    <span className="connections-status connections-status-disconnected">
                        <ExclamationTriangleIcon className="connections-status-icon"/>
                        Not connected
                    </span>
                )}

                {accountLabel && (
                    <div className="connections-meta">Connected as {accountLabel}</div>
                )}

                {message && (
                    <div className="connections-message">{message}</div>
                )}
            </div>

            <div className="connections-actions">
                <button
                    type="button"
                    className="connections-connect-button"
                    onClick={onConnect}
                    disabled={!canConnect}
                >
                    <ArrowsRightLeftIcon className="connections-button-icon"/>
                    {connected ? 'Reconnect' : 'Connect'}
                </button>

                {connected && supportsRevoke && (
                    <button
                        type="button"
                        className="connections-disconnect-link"
                        onClick={onDisconnect}
                    >
                        Disconnect
                    </button>
                )}
            </div>
        </div>
    );
};

const ConnectionsSettings = () => {
    const [connectionState, setConnectionState] = useState({});
    const [authUris, setAuthUris] = useState({});
    const [accounts, setAccounts] = useState({});
    const [messages, setMessages] = useState({});
    const [confirmingDisconnect, setConfirmingDisconnect] = useState(null);
    const [disconnecting, setDisconnecting] = useState(false);

    const showAccount = useCallback((providerId, account, message) => {
        setAccounts((currentAccounts) => ({...currentAccounts, [providerId]: account}));
        setMessages((currentMessages) => ({...currentMessages, [providerId]: message}));
    }, []);

    const loadGoogleProfile = useCallback(async () => {
        try {
            const profile = await googleAuthService.profile();
            showAccount('google', profile?.emailAddress ?? null, '');
        } catch (caughtError) {
            log.error('[ConnectionsSettings] Failed to load Google profile:', caughtError);
            showAccount('google', null, caughtError.status === 400
                ? GOOGLE_RECONNECT_MESSAGE
                : 'Could not read your Google profile right now.');
        }
    }, [showAccount]);

    const loadPreferences = useCallback(async () => {
        try {
            const userPreferences = await userPreferencesService.get();

            setConnectionState((currentState) => ({
                ...currentState,
                atlassian: Boolean(userPreferences.atlassianAuthentication),
                google: Boolean(userPreferences.googleAuthentication),
            }));

            if (userPreferences.googleAuthentication) {
                await loadGoogleProfile();
            } else {
                showAccount('google', null, '');
            }
        } catch (caughtError) {
            log.error('[ConnectionsSettings] Failed to load preferences:', caughtError);
        }
    }, [loadGoogleProfile, showAccount]);

    const loadGithubConnection = useCallback(async () => {
        try {
            const connection = await githubAuthService.connection();
            setConnectionState((currentState) => ({...currentState, github: connection.connected}));
            showAccount('github', connection.login, '');
        } catch (caughtError) {
            log.error('[ConnectionsSettings] Failed to load the GitHub connection:', caughtError);

            if (caughtError.status === 400) {
                setConnectionState((currentState) => ({...currentState, github: true}));
                showAccount('github', null, GITHUB_RECONNECT_MESSAGE);
            } else {
                setConnectionState((currentState) => ({...currentState, github: null}));
                showAccount('github', null, 'Could not check your GitHub connection right now.');
            }
        }
    }, [showAccount]);

    const loadConnectionState = useCallback(
        () => Promise.all([loadPreferences(), loadGithubConnection()]),
        [loadPreferences, loadGithubConnection]);

    useEffect(() => {
        CONNECTION_PROVIDERS.filter((provider) => !provider.linkOnConnect).forEach((provider) => {
            provider.authService.authUri()
                .then((authUri) => {
                    setAuthUris((currentAuthUris) => ({...currentAuthUris, [provider.id]: authUri?.uri ?? null}));
                })
                .catch((caughtError) => {
                    log.error(`[ConnectionsSettings] Failed to load ${provider.name} auth URI:`, caughtError);
                });
        });

        void loadConnectionState();
    }, [loadConnectionState]);

    const handleConnect = async (provider) => {
        if (!provider.linkOnConnect) {
            window.location.href = authUris[provider.id];
            return;
        }

        try {
            const {uri} = await provider.authService.authUri();
            window.location.href = uri;
        } catch (caughtError) {
            log.error(`[ConnectionsSettings] Failed to load ${provider.name} auth URI:`, caughtError);
            toast.error(`Could not start the ${provider.name} connection. Please try again.`);
        }
    };

    const handleDisconnect = async () => {
        const {name, authService} = confirmingDisconnect;
        setDisconnecting(true);

        try {
            await authService.revoke();
            toast(`${name} account disconnected`);
            await loadConnectionState();
        } catch (caughtError) {
            log.error(`[ConnectionsSettings] Failed to revoke ${name} access:`, caughtError);
            toast.error(`Could not disconnect your ${name} account. Please try again.`);
        } finally {
            setDisconnecting(false);
            setConfirmingDisconnect(null);
        }
    };

    return (
        <div className="connections-container">
            <h2>Connections</h2>
            <p className="settings-content-subtitle">
                Link external accounts to unlock document ingestion and integrations.
            </p>

            {CONNECTION_PROVIDERS.map((provider) => (
                <ConnectionCard
                    key={provider.id}
                    provider={provider}
                    connected={connectionState[provider.id]}
                    canConnect={provider.linkOnConnect || Boolean(authUris[provider.id])}
                    accountLabel={accounts[provider.id]}
                    message={messages[provider.id]}
                    onConnect={() => handleConnect(provider)}
                    onDisconnect={() => setConfirmingDisconnect(provider)}
                />
            ))}

            {confirmingDisconnect && (
                <div className="connections-confirm">
                    <div className="connections-confirm-text">
                        {confirmingDisconnect.disconnectWarning}
                    </div>
                    <div className="connections-confirm-actions">
                        <button
                            type="button"
                            className="connections-confirm-button"
                            onClick={handleDisconnect}
                            disabled={disconnecting}
                        >
                            {disconnecting ? 'Disconnecting...' : 'Disconnect'}
                        </button>
                        <button
                            type="button"
                            className="connections-cancel-button"
                            onClick={() => setConfirmingDisconnect(null)}
                            disabled={disconnecting}
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            )}

            <ConnectedAgents/>
        </div>
    );
};

export default ConnectionsSettings;
