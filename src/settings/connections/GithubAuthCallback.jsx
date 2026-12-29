import {useEffect, useRef} from 'react';
import {useNavigate} from 'react-router';
import {toast} from 'react-toastify';
import log from 'loglevel';
import githubAuthService from '../../service/GithubAuthService.js';
import './GithubAuthCallback.css';

const CALLBACK_PATH = '/github/auth/callback';
const CALLBACK_STASH_KEY = 'githubAuthCallbackParams';

const captureCallbackParams = () => {
    if (window.location.pathname !== CALLBACK_PATH) {
        return '';
    }

    if (window.location.search) {
        sessionStorage.setItem(CALLBACK_STASH_KEY, window.location.search);

        return window.location.search;
    }

    return sessionStorage.getItem(CALLBACK_STASH_KEY) ?? '';
};

const initialSearch = captureCallbackParams();

const GithubAuthCallback = () => {
    const navigate = useNavigate();
    const exchangeStarted = useRef(false);

    useEffect(() => {
        if (exchangeStarted.current) {
            return;
        }

        exchangeStarted.current = true;

        sessionStorage.removeItem(CALLBACK_STASH_KEY);

        const returnToConnections = () => {
            navigate('/settings/connections', {replace: true});
        };

        const queryParams = new URLSearchParams(initialSearch);
        const authorizationCode = queryParams.get('code');
        const state = queryParams.get('state');
        const authorizationError = queryParams.get('error');

        if (authorizationError) {
            log.warn('[GithubAuthCallback] GitHub declined:', authorizationError);
            toast.error('GitHub connection was cancelled.');
            returnToConnections();

            return;
        }

        if (!authorizationCode || !state) {
            returnToConnections();

            return;
        }

        githubAuthService.authCallback(authorizationCode, state)
            .then(() => {
                toast('GitHub account connected');
            })
            .catch((caughtError) => {
                log.error('[GithubAuthCallback] Connecting failed with status', caughtError.status);
                toast.error(caughtError.status === 400
                    ? 'GitHub declined the connection. Please try connecting again.'
                    : 'Could not connect your GitHub account. Please try again.');
            })
            .finally(() => {
                returnToConnections();
            });
    }, [navigate]);

    return <div className="github-auth-callback">Connecting your GitHub account…</div>;
};

export default GithubAuthCallback;
