import React, { useCallback, useEffect, useState } from 'react';
import {
    App,
    Avatar,
    Button,
    Form,
    Input,
    Modal,
    Pagination,
    Select,
    Space,
    Table,
    Tag,
    theme,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
    CheckCircleOutlined,
    KeyOutlined,
    SafetyCertificateOutlined,
    StopOutlined,
    UserOutlined,
} from '@ant-design/icons';
import type { User } from '../../data/Model';
import userService from '../../services/userService';
import { getApiErrorMessage } from '../../services/apiTypes';
import { useAuth } from '../../context/auth-context';
import { useIsMobile } from '../../utils/useIsMobile';

interface PasswordFormValues {
    newPassword: string;
}

const PAGE_SIZE = 10;

const UserMgt: React.FC = () => {
    const { token } = theme.useToken();
    const { message, modal } = App.useApp();
    const { user: currentUser } = useAuth();
    const isMobile = useIsMobile();

    const [users, setUsers] = useState<User[]>([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [keyword, setKeyword] = useState('');
    const [roleFilter, setRoleFilter] = useState<number | undefined>(undefined);
    const [statusFilter, setStatusFilter] = useState<number | undefined>(undefined);

    const [passwordModalOpen, setPasswordModalOpen] = useState(false);
    const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
    const [passwordSubmitting, setPasswordSubmitting] = useState(false);
    const [passwordForm] = Form.useForm<PasswordFormValues>();

    const fetchUsers = useCallback(
        async (pageVal: number) => {
            setLoading(true);
            try {
                const result = await userService.getUsers(pageVal, PAGE_SIZE, {
                    username: keyword.trim() || undefined,
                    role: roleFilter,
                    status: statusFilter,
                });
                setUsers(result.list);
                setTotal(result.total);
            } catch (error) {
                message.error(getApiErrorMessage(error, '加载用户失败'));
            } finally {
                setLoading(false);
            }
        },
        [keyword, roleFilter, statusFilter, message]
    );

    useEffect(() => {
        void fetchUsers(page);
    }, [page, fetchUsers]);

    const handleToggleStatus = async (record: User) => {
        const nextStatus = record.status === 1 ? 0 : 1;
        try {
            await userService.updateStatus(record.id, nextStatus);
            message.success(`用户 ${record.username} 已${nextStatus === 1 ? '启用' : '禁用'}`);
            await fetchUsers(page);
        } catch (error) {
            message.error(getApiErrorMessage(error, '修改用户状态失败'));
        }
    };

    const handleToggleRole = (record: User) => {
        if (record.id === currentUser?.id) {
            message.warning('不能修改当前登录管理员自己的角色');
            return;
        }
        const nextRole = record.role === 1 ? 0 : 1;
        modal.confirm({
            title: nextRole === 1 ? `将 ${record.username} 设为管理员？` : `取消 ${record.username} 的管理员角色？`,
            content: nextRole === 1 ? '该用户将可以访问管理后台。' : '该用户将变为普通用户。',
            okText: '确认',
            cancelText: '取消',
            onOk: async () => {
                try {
                    await userService.updateRole(record.id, nextRole);
                    message.success('用户角色已更新');
                    await fetchUsers(page);
                } catch (error) {
                    message.error(getApiErrorMessage(error, '修改用户角色失败'));
                }
            },
        });
    };

    const openResetPassword = (record: User) => {
        setPasswordTarget(record);
        passwordForm.resetFields();
        setPasswordModalOpen(true);
    };

    const handleResetPassword = async () => {
        if (!passwordTarget) return;
        try {
            const values = await passwordForm.validateFields();
            setPasswordSubmitting(true);
            await userService.resetPassword(passwordTarget.id, values.newPassword);
            message.success(`已重置 ${passwordTarget.username} 的密码`);
            setPasswordModalOpen(false);
        } catch (error) {
            if (error && typeof error === 'object' && 'errorFields' in error) {
                return;
            }
            message.error(getApiErrorMessage(error, '重置密码失败'));
        } finally {
            setPasswordSubmitting(false);
        }
    };

    const renderActions = (record: User) => (
        <Space wrap size={[8, 8]}>
            {record.role !== 1 && (
                <Button
                    className="user-status-btn"
                    danger={record.status === 1}
                    type={record.status === 0 ? 'primary' : 'default'}
                    icon={record.status === 1 ? <StopOutlined /> : <CheckCircleOutlined />}
                    onClick={() => void handleToggleStatus(record)}
                >
                    {record.status === 1 ? '禁用' : '启用'}
                </Button>
            )}
            {record.id !== currentUser?.id && (
                <Button
                    className="user-role-btn"
                    icon={<SafetyCertificateOutlined />}
                    onClick={() => handleToggleRole(record)}
                >
                    {record.role === 1 ? '取消管理员' : '设为管理员'}
                </Button>
            )}
            <Button
                className="user-reset-btn"
                icon={<KeyOutlined />}
                onClick={() => openResetPassword(record)}
            >
                重置密码
            </Button>
        </Space>
    );

    const columns: ColumnsType<User> = [
        { title: 'ID', dataIndex: 'id', key: 'id', width: 64 },
        {
            title: '头像',
            dataIndex: 'avatar_url',
            key: 'avatar_url',
            render: (url: string) => <Avatar src={url || undefined} icon={<UserOutlined />} />,
        },
        { title: '用户名', dataIndex: 'username', key: 'username' },
        {
            title: '角色',
            dataIndex: 'role',
            key: 'role',
            render: (role: number) => (
                <Tag color={role === 1 ? 'gold' : 'blue'}>{role === 1 ? '管理员' : '普通用户'}</Tag>
            ),
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            render: (status: number) => (
                <Tag color={status === 1 ? 'success' : 'error'}>{status === 1 ? '正常' : '禁用'}</Tag>
            ),
        },
        {
            title: '注册时间',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 180,
            render: (value: string) => (value ? value.replace('T', ' ') : '-'),
        },
        {
            title: '操作',
            key: 'action',
            render: (_: unknown, record: User) => renderActions(record),
        },
    ];

    return (
        <div>
            <div className="admin-page-header">
                <h2 style={{ color: token.colorTextHeading }}>用户管理</h2>
            </div>

            <div className="admin-toolbar">
                <Input.Search
                    placeholder="搜索用户名"
                    allowClear
                    onSearch={(value) => {
                        setKeyword(value.trim());
                        setPage(1);
                    }}
                    style={{ width: 240 }}
                />
                <Select
                    allowClear
                    placeholder="角色"
                    value={roleFilter}
                    onChange={(value) => {
                        setRoleFilter(value);
                        setPage(1);
                    }}
                    style={{ width: 130 }}
                    options={[
                        { value: 0, label: '普通用户' },
                        { value: 1, label: '管理员' },
                    ]}
                />
                <Select
                    allowClear
                    placeholder="状态"
                    value={statusFilter}
                    onChange={(value) => {
                        setStatusFilter(value);
                        setPage(1);
                    }}
                    style={{ width: 120 }}
                    options={[
                        { value: 1, label: '正常' },
                        { value: 0, label: '禁用' },
                    ]}
                />
            </div>

            {isMobile ? (
                <>
                    <div className="admin-mobile-list">
                        {users.map((record) => (
                            <div
                                key={record.id}
                                className="admin-mobile-card"
                                style={{
                                    backgroundColor: token.colorBgContainer,
                                    borderColor: token.colorBorderSecondary,
                                }}
                            >
                                <div className="admin-mobile-card-head">
                                    <Avatar src={record.avatar_url || undefined} icon={<UserOutlined />} size={44} />
                                    <div className="admin-mobile-card-main">
                                        <div className="admin-mobile-card-title">{record.username}</div>
                                        <div className="admin-mobile-card-meta">
                                            <span>ID: {record.id}</span>
                                            <Tag color={record.role === 1 ? 'gold' : 'blue'}>
                                                {record.role === 1 ? '管理员' : '普通用户'}
                                            </Tag>
                                            <Tag color={record.status === 1 ? 'success' : 'error'}>
                                                {record.status === 1 ? '正常' : '禁用'}
                                            </Tag>
                                        </div>
                                        <div className="admin-mobile-card-meta">
                                            注册时间：{record.created_at ? record.created_at.replace('T', ' ') : '-'}
                                        </div>
                                    </div>
                                </div>
                                <div className="admin-mobile-card-actions">{renderActions(record)}</div>
                            </div>
                        ))}
                    </div>
                    <Pagination
                        className="admin-pagination"
                        current={page}
                        pageSize={PAGE_SIZE}
                        total={total}
                        showSizeChanger={false}
                        onChange={(nextPage) => setPage(nextPage)}
                    />
                </>
            ) : (
                <div className="admin-table-wrap">
                    <Table
                        columns={columns}
                        dataSource={users}
                        rowKey="id"
                        loading={loading}
                        pagination={{
                            current: page,
                            pageSize: PAGE_SIZE,
                            total,
                            showSizeChanger: false,
                            onChange: (nextPage) => setPage(nextPage),
                        }}
                    />
                </div>
            )}

            <Modal
                title={passwordTarget ? `重置密码 - ${passwordTarget.username}` : '重置密码'}
                open={passwordModalOpen}
                onCancel={() => setPasswordModalOpen(false)}
                onOk={() => void handleResetPassword()}
                confirmLoading={passwordSubmitting}
                okText="确认重置"
                cancelText="取消"
                destroyOnHidden
            >
                <Form form={passwordForm} layout="vertical">
                    <Form.Item
                        name="newPassword"
                        label="新密码"
                        rules={[
                            { required: true, message: '请输入新密码' },
                            { min: 6, max: 100, message: '新密码长度需在 6 到 100 个字符之间' },
                        ]}
                    >
                        <Input.Password placeholder="请输入 6～100 位新密码" autoComplete="new-password" />
                    </Form.Item>
                </Form>
            </Modal>
        </div>
    );
};

export default UserMgt;
