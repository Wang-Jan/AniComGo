import React, { useState, type ReactNode } from 'react';
import Cookies from 'js-cookie';
import { type User } from '../data/Model';
import { AuthContext } from './auth-context';

const readStoredSession = (): { token: string | null; user: User | null } => {
    const storedToken = Cookies.get('token');
    const storedUser = localStorage.getItem('user');
    if (!storedToken || !storedUser) {
        return { token: null, user: null };
    }
    try {
        return { token: storedToken, user: JSON.parse(storedUser) as User };
    } catch {
        Cookies.remove('token');
        localStorage.removeItem('user');
        return { token: null, user: null };
    }
};

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [initialSession] = useState(readStoredSession);
    const [user, setUser] = useState<User | null>(initialSession.user);
    const [token, setToken] = useState<string | null>(initialSession.token);
    const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

    const login = (newToken: string, newUser: User) => {
        setToken(newToken);
        setUser(newUser);
        Cookies.set('token', newToken, { expires: 7 }); 
        localStorage.setItem('user', JSON.stringify(newUser));
        closeLoginModal();
    };

    const logout = () => {
        setToken(null);
        setUser(null);
        Cookies.remove('token');
        localStorage.removeItem('user');
    };

    const updateUser = (newUser: User) => {
        setUser(newUser);
        localStorage.setItem('user', JSON.stringify(newUser));
    };

    const openLoginModal = () => setIsLoginModalOpen(true);
    const closeLoginModal = () => setIsLoginModalOpen(false);

    return (
        <AuthContext.Provider value={{
            user,
            token,
            login,
            updateUser,
            logout,
            isAuthenticated: !!user,
            isLoginModalOpen,
            openLoginModal,
            closeLoginModal
        }}>
            {children}
        </AuthContext.Provider>
    );
};
