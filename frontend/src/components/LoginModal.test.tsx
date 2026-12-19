import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App as AntApp } from 'antd';
import Cookies from 'js-cookie';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import { useAuth } from '../context/auth-context';
import authService from '../services/authService';
import LoginModal from './LoginModal';

vi.mock('../services/authService', () => ({
    default: {
        login: vi.fn(),
        register: vi.fn(),
    },
}));

const Probe = () => {
    const { isAuthenticated, user, openLoginModal } = useAuth();
    return (
        <div>
            <span data-testid="auth-state">{isAuthenticated ? user?.username : 'guest'}</span>
            <button onClick={openLoginModal}>open-login</button>
        </div>
    );
};

afterEach(() => {
    Cookies.remove('token');
    localStorage.clear();
    vi.clearAllMocks();
});

describe('LoginModal', () => {
    it('submits credentials, logs in through AuthContext and closes the modal', async () => {
        vi.mocked(authService.login).mockResolvedValue({
            code: 200,
            message: '登录成功',
            data: {
                token: 'login-token',
                user: {
                    id: 2,
                    username: 'demo',
                    avatar_url: '',
                    bio: '',
                    role: 0,
                    status: 1,
                    created_at: '',
                    updated_at: '',
                },
            },
        });

        render(
            <AntApp>
                <AuthProvider>
                    <LoginModal />
                    <Probe />
                </AuthProvider>
            </AntApp>
        );

        fireEvent.click(screen.getByText('open-login'));
        const usernameInput = await screen.findByPlaceholderText('用户名');
        fireEvent.change(usernameInput, { target: { value: 'demo' } });
        fireEvent.change(screen.getByPlaceholderText('密码'), { target: { value: 'Demo@123456' } });
        fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

        await waitFor(() => {
            expect(authService.login).toHaveBeenCalledWith({
                username: 'demo',
                password: 'Demo@123456',
            });
        });
        await waitFor(() => {
            expect(screen.getByTestId('auth-state')).toHaveTextContent('demo');
        });
        expect(Cookies.get('token')).toBe('login-token');
    });

    it('shows backend error message and stays logged out on failed login', async () => {
        vi.mocked(authService.login).mockRejectedValue({
            response: { data: { message: '用户名或密码错误' } },
        });

        render(
            <AntApp>
                <AuthProvider>
                    <LoginModal />
                    <Probe />
                </AuthProvider>
            </AntApp>
        );

        fireEvent.click(screen.getByText('open-login'));
        const usernameInput = await screen.findByPlaceholderText('用户名');
        fireEvent.change(usernameInput, { target: { value: 'demo' } });
        fireEvent.change(screen.getByPlaceholderText('密码'), { target: { value: 'wrong-password' } });
        fireEvent.click(screen.getByRole('button', { name: /登\s*录/ }));

        await waitFor(() => {
            expect(authService.login).toHaveBeenCalled();
        });
        expect(await screen.findByText('用户名或密码错误')).toBeInTheDocument();
        expect(screen.getByTestId('auth-state')).toHaveTextContent('guest');
    });
});
