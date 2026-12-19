import { act, fireEvent, render, screen } from '@testing-library/react';
import Cookies from 'js-cookie';
import { afterEach, describe, expect, it } from 'vitest';
import { AuthProvider } from './AuthContext';
import { useAuth } from './auth-context';
import type { User } from '../data/Model';

const demoUser: User = {
    id: 2,
    username: 'demo',
    avatar_url: '/uploads/avatar/demo.png',
    bio: '测试用户',
    role: 0,
    status: 1,
    created_at: '2026-01-01T00:00:00',
    updated_at: '2026-01-01T00:00:00',
};

const AuthProbe = () => {
    const auth = useAuth();
    return (
        <div>
            <span data-testid="username">{auth.user?.username || 'guest'}</span>
            <span data-testid="token">{auth.token || 'none'}</span>
            <span data-testid="modal">{auth.isLoginModalOpen ? 'open' : 'closed'}</span>
            <button onClick={() => auth.login('token-1', demoUser)}>login</button>
            <button onClick={() => auth.updateUser({ ...demoUser, bio: '已更新' })}>update</button>
            <button onClick={auth.logout}>logout</button>
            <button onClick={auth.openLoginModal}>open-modal</button>
            <button onClick={auth.closeLoginModal}>close-modal</button>
        </div>
    );
};

const renderProvider = () => render(
    <AuthProvider>
        <AuthProbe />
    </AuthProvider>
);

afterEach(() => {
    Cookies.remove('token');
    localStorage.clear();
});

describe('AuthContext', () => {
    it('restores session synchronously from cookie and localStorage', () => {
        Cookies.set('token', 'stored-token');
        localStorage.setItem('user', JSON.stringify(demoUser));

        renderProvider();

        expect(screen.getByTestId('username')).toHaveTextContent('demo');
        expect(screen.getByTestId('token')).toHaveTextContent('stored-token');
    });

    it('ignores malformed stored user data', () => {
        Cookies.set('token', 'stored-token');
        localStorage.setItem('user', '{bad-json');

        renderProvider();

        expect(screen.getByTestId('username')).toHaveTextContent('guest');
        expect(screen.getByTestId('token')).toHaveTextContent('none');
        expect(Cookies.get('token')).toBeUndefined();
        expect(localStorage.getItem('user')).toBeNull();
    });

    it('supports login, updateUser, modal toggles and logout persistence', () => {
        renderProvider();

        act(() => {
            fireEvent.click(screen.getByText('login'));
        });
        expect(screen.getByTestId('username')).toHaveTextContent('demo');
        expect(screen.getByTestId('token')).toHaveTextContent('token-1');
        expect(Cookies.get('token')).toBe('token-1');
        expect(JSON.parse(localStorage.getItem('user') || '{}').username).toBe('demo');

        act(() => {
            fireEvent.click(screen.getByText('update'));
        });
        expect(JSON.parse(localStorage.getItem('user') || '{}').bio).toBe('已更新');

        act(() => {
            fireEvent.click(screen.getByText('open-modal'));
        });
        expect(screen.getByTestId('modal')).toHaveTextContent('open');
        act(() => {
            fireEvent.click(screen.getByText('close-modal'));
        });
        expect(screen.getByTestId('modal')).toHaveTextContent('closed');

        act(() => {
            fireEvent.click(screen.getByText('logout'));
        });
        expect(screen.getByTestId('username')).toHaveTextContent('guest');
        expect(Cookies.get('token')).toBeUndefined();
        expect(localStorage.getItem('user')).toBeNull();
    });
});
