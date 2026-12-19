import React, { useState, useEffect } from 'react';
import { App, Modal, Form, Input, Button, theme } from 'antd';
import { UserOutlined, LockOutlined } from '@ant-design/icons';
import { useAuth } from '../context/auth-context';
import authService from '../services/authService';

interface AuthFormValues {
    username: string;
    password: string;
    confirmPassword?: string;
}

const LoginModal: React.FC = () => {
    const { isLoginModalOpen, closeLoginModal, login: authContextLogin } = useAuth();
    const { message } = App.useApp();
    const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
    const [form] = Form.useForm<AuthFormValues>();
    const [loading, setLoading] = useState(false);
    const { token } = theme.useToken();

    useEffect(() => {
        if (isLoginModalOpen) {
            form.resetFields();
        }
    }, [isLoginModalOpen, activeTab, form]);

    const handleSubmit = async (values: AuthFormValues) => {
        setLoading(true);
        try {
            const response =
                activeTab === 'login'
                    ? await authService.login({
                        username: values.username,
                        password: values.password,
                    })
                    : await authService.register({
                        username: values.username,
                        password: values.password,
                    });

            if (response.code === 200) {
                authContextLogin(response.data.token, response.data.user);
                message.success(activeTab === 'login' ? '登录成功！' : '注册成功！已自动登录');
                closeLoginModal();
            } else {
                message.error(response.message || (activeTab === 'login' ? '登录失败' : '注册失败'));
            }
        } catch (error) {
            const errorMessage =
                (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                '操作失败，请重试';
            message.error(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            className="auth-modal"
            title={null}
            footer={null}
            open={isLoginModalOpen}
            onCancel={closeLoginModal}
            width={400}
            destroyOnHidden
            centered
        >
            <div className="auth-header">
                <h2 style={{ color: token.colorPrimary }}>AniComGo</h2>
                <p style={{ color: token.colorTextSecondary }}>
                    {activeTab === 'login' ? '欢迎回来' : '创建新账号'}
                </p>
            </div>

            <Form
                form={form}
                name="auth_form"
                onFinish={handleSubmit}
                layout="vertical"
                size="large"
                initialValues={{ remember: true }}
            >
                <Form.Item
                    name="username"
                    rules={[
                        { required: true, message: '请输入用户名' },
                        ...(activeTab === 'register'
                            ? [{ min: 3, max: 50, message: '用户名长度需在 3 到 50 个字符之间' }]
                            : []),
                    ]}
                >
                    <Input prefix={<UserOutlined />} placeholder="用户名" autoComplete="username" />
                </Form.Item>

                <Form.Item
                    name="password"
                    rules={[
                        { required: true, message: '请输入密码' },
                        ...(activeTab === 'register'
                            ? [{ min: 6, max: 100, message: '密码长度需在 6 到 100 个字符之间' }]
                            : []),
                    ]}
                >
                    <Input.Password
                        prefix={<LockOutlined />}
                        placeholder="密码"
                        autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
                    />
                </Form.Item>

                {activeTab === 'register' && (
                    <Form.Item
                        name="confirmPassword"
                        dependencies={['password']}
                        rules={[
                            { required: true, message: '请确认密码' },
                            ({ getFieldValue }) => ({
                                validator(_, value) {
                                    if (!value || getFieldValue('password') === value) {
                                        return Promise.resolve();
                                    }
                                    return Promise.reject(new Error('两次输入的密码不一致!'));
                                },
                            }),
                        ]}
                    >
                        <Input.Password
                            prefix={<LockOutlined />}
                            placeholder="确认密码"
                            autoComplete="new-password"
                        />
                    </Form.Item>
                )}

                <Form.Item>
                    <Button type="primary" htmlType="submit" block loading={loading}>
                        {activeTab === 'login' ? '登录' : '注册'}
                    </Button>
                </Form.Item>

                <div className="auth-switch">
                    {activeTab === 'login' ? (
                        <>
                            <span>还没有账号？</span>
                            <a onClick={() => setActiveTab('register')}>立即注册</a>
                        </>
                    ) : (
                        <>
                            <span>已有账号？</span>
                            <a onClick={() => setActiveTab('login')}>去登录</a>
                        </>
                    )}
                </div>
            </Form>
        </Modal>
    );
};

export default LoginModal;
