import {StrictMode} from 'react';
import {render, waitFor} from '@testing-library/react';
import {describe, it, expect, vi, beforeEach} from 'vitest';

const {navigateMock, githubAuthServiceMock, toastMock} = vi.hoisted(() => ({
    navigateMock: vi.fn(),
    githubAuthServiceMock: {authCallback: vi.fn()},
    toastMock: Object.assign(vi.fn(), {error: vi.fn()}),
}));

vi.mock('react-router', () => ({useNavigate: () => navigateMock}));

vi.mock('../../../src/service/GithubAuthService.js', () => ({default: githubAuthServiceMock}));

vi.mock('react-toastify', () => ({toast: toastMock, ToastContainer: () => null, Bounce: {}}));

vi.mock('loglevel', () => ({default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()}}));

const loadCallback = async (search) => {
    window.history.replaceState({}, '', `/github/auth/callback${search}`);
    vi.resetModules();

    return (await import('../../../src/settings/connections/GithubAuthCallback.jsx')).default;
};

const expectReturnToConnections = () => waitFor(() => {
    expect(navigateMock).toHaveBeenCalledWith('/settings/connections', {replace: true});
});

beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
});

describe('GithubAuthCallback', () => {
    it('sends the code and state once, even under StrictMode, and lands on Connections', async () => {
        githubAuthServiceMock.authCallback.mockResolvedValue(null);
        const GithubAuthCallback = await loadCallback('?code=code-1&state=state-1');

        render(<StrictMode><GithubAuthCallback/></StrictMode>);

        await expectReturnToConnections();
        expect(githubAuthServiceMock.authCallback).toHaveBeenCalledTimes(1);
        expect(githubAuthServiceMock.authCallback).toHaveBeenCalledWith('code-1', 'state-1');
        expect(toastMock).toHaveBeenCalledWith('GitHub account connected');
    });

    it('recovers the code and state after a login redirect dropped them', async () => {
        githubAuthServiceMock.authCallback.mockResolvedValue(null);
        await loadCallback('?code=code-2&state=state-2');
        const GithubAuthCallback = await loadCallback('');

        render(<GithubAuthCallback/>);

        await expectReturnToConnections();
        expect(githubAuthServiceMock.authCallback).toHaveBeenCalledWith('code-2', 'state-2');
    });

    it('treats a declined consent as cancelled', async () => {
        const GithubAuthCallback = await loadCallback('?error=access_denied&state=state-3');

        render(<GithubAuthCallback/>);

        await expectReturnToConnections();
        expect(toastMock.error).toHaveBeenCalledWith('GitHub connection was cancelled.');
        expect(githubAuthServiceMock.authCallback).not.toHaveBeenCalled();
    });

    it.each(['', '?code=code-4', '?state=state-4'])('sends nothing without both a code and a state (%s)', async (search) => {
        const GithubAuthCallback = await loadCallback(search);

        render(<GithubAuthCallback/>);

        await expectReturnToConnections();
        expect(githubAuthServiceMock.authCallback).not.toHaveBeenCalled();
    });

    it.each([
        [400, 'GitHub declined the connection. Please try connecting again.'],
        [503, 'Could not connect your GitHub account. Please try again.'],
    ])('explains a %s', async (status, message) => {
        githubAuthServiceMock.authCallback.mockRejectedValue(Object.assign(new Error('no'), {status}));
        const GithubAuthCallback = await loadCallback('?code=code-5&state=state-5');

        render(<GithubAuthCallback/>);

        await expectReturnToConnections();
        expect(toastMock.error).toHaveBeenCalledWith(message);
    });
});
