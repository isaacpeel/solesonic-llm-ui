import {fireEvent, render, screen} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router';
import {describe, expect, it, vi} from 'vitest';

import UserDialog from '../../src/settings/UserDialog.jsx';

vi.mock('../../src/providers/KeycloakProvider.jsx', () => ({
    useKeycloak: () => ({logout: vi.fn(), hasRole: () => false, hasGroup: () => false, user: null}),
}));

vi.mock('../../src/service/AuthService.js', () => ({
    default: {getUsername: vi.fn().mockResolvedValue('Isaac')},
}));

vi.mock('../../src/sharedsessions/useSharedSessionsWaiting.js', () => ({default: () => false}));

describe('UserDialog', () => {
    it('opens the gallery from the menu, for a user with no admin role', () => {
        const {container} = render(
            <MemoryRouter>
                <UserDialog/>
                <Routes>
                    <Route path="/" element={null}/>
                    <Route path="/gallery" element={<p>The gallery</p>}/>
                </Routes>
            </MemoryRouter>
        );

        fireEvent.click(container.querySelector('.icon-wrapper'));
        fireEvent.click(screen.getByText('Gallery'));

        expect(screen.getByText('The gallery')).toBeDefined();
        expect(screen.queryByText('Settings')).toBeNull();
    });
});
