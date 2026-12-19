import React, { type ReactNode } from 'react';
import { Layout, theme } from 'antd';
import heroImage from '../assets/background.jpg';

const { Content, Footer } = Layout;

interface PageLayoutProps {
    children: ReactNode;
    backdropImage?: string;
    maxWidth?: number;
}

const PageLayout: React.FC<PageLayoutProps> = ({ children, backdropImage, maxWidth = 1200 }) => {
    const { token } = theme.useToken();

    return (
        <Layout className="app-layout" style={{ background: 'transparent' }}>
            <div
                className="app-backdrop"
                aria-hidden="true"
                style={{
                    backgroundImage: `url(${backdropImage || heroImage})`,
                    backgroundColor: token.colorBgLayout,
                }}
            />
            <Content className="page-content">
                <div className="page-container" style={{ maxWidth }}>
                    {children}
                </div>
            </Content>
            <Footer className="app-footer" style={{ color: token.colorTextDescription }}>
                AniComGo ©2026
            </Footer>
        </Layout>
    );
};

export default PageLayout;
