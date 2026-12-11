import {render, waitFor, fireEvent, screen} from '@testing-library/react';
import {describe, it, expect, vi, beforeEach} from 'vitest';

vi.mock('../../../src/service/AgentDelegationService.js', () => ({
    default: {
        list: vi.fn(),
        grant: vi.fn(),
        revoke: vi.fn(),
    },
}));

vi.mock('react-toastify', () => ({
    toast: Object.assign(vi.fn(), {error: vi.fn()}),
    ToastContainer: () => null,
    Bounce: {},
}));

vi.mock('loglevel', () => ({
    default: {error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn()},
}));

import agentDelegationService from '../../../src/service/AgentDelegationService.js';
import ConnectedAgents from '../../../src/settings/connections/ConnectedAgents.jsx';
import {toast} from 'react-toastify';

describe('ConnectedAgents', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('lets a user allow an agent to act for them', async () => {
        agentDelegationService.list
            .mockResolvedValueOnce([{agent: 'jobs', granted: false, grantedAt: null, lastUsed: null}])
            .mockResolvedValueOnce([{agent: 'jobs', granted: true, grantedAt: '2026-12-11T17:00:00Z', lastUsed: null}]);
        agentDelegationService.grant.mockResolvedValue({agent: 'jobs', granted: true});

        render(<ConnectedAgents/>);

        fireEvent.click(await screen.findByRole('button', {name: 'Allow'}));

        await waitFor(() => expect(agentDelegationService.grant).toHaveBeenCalledWith('jobs'));
        expect(await screen.findByText('Allowed')).toBeTruthy();
        expect(toast).toHaveBeenCalledWith('Jobs agent can now act for you');
    });

    it('lets a user remove an agent they allowed', async () => {
        agentDelegationService.list
            .mockResolvedValueOnce([{agent: 'jobs', granted: true, grantedAt: '2026-12-11T17:00:00Z', lastUsed: '2026-12-11T17:30:00Z'}])
            .mockResolvedValueOnce([{agent: 'jobs', granted: false, grantedAt: null, lastUsed: null}]);
        agentDelegationService.revoke.mockResolvedValue(undefined);

        render(<ConnectedAgents/>);

        expect(await screen.findByText(/Last acted for you/)).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Remove'}));

        await waitFor(() => expect(agentDelegationService.revoke).toHaveBeenCalledWith('jobs'));
        expect(await screen.findByText('Not allowed')).toBeTruthy();
    });

    it('shows nothing when no agent can act in the background', async () => {
        agentDelegationService.list.mockResolvedValue([]);

        const {container} = render(<ConnectedAgents/>);

        await waitFor(() => expect(agentDelegationService.list).toHaveBeenCalled());
        expect(container.textContent).toBe('');
    });

    it('says so when the list cannot be loaded', async () => {
        agentDelegationService.list.mockRejectedValue(new Error('down'));

        render(<ConnectedAgents/>);

        expect(await screen.findByText('Could not load your connected agents right now.')).toBeTruthy();
    });
});
