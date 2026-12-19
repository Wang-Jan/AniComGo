import React, { useCallback, useEffect, useState } from 'react';
import {
    App,
    Button,
    Checkbox,
    Input,
    Pagination,
    Select,
    Space,
    Table,
    Tag,
    Tooltip,
    theme,
} from 'antd';
import type { ColumnsType, TableProps } from 'antd/es/table';
import { CheckOutlined, CloseOutlined, DeleteOutlined } from '@ant-design/icons';
import type { Comment } from '../../data/Model';
import commentService from '../../services/commentService';
import { getApiErrorMessage } from '../../services/apiTypes';
import { useIsMobile } from '../../utils/useIsMobile';

const PAGE_SIZE = 10;

const formatTime = (value: string): string => (value ? value.replace('T', ' ') : '-');

const CommentAudit: React.FC = () => {
    const { token } = theme.useToken();
    const { message, modal } = App.useApp();
    const isMobile = useIsMobile();

    const [comments, setComments] = useState<Comment[]>([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [statusFilter, setStatusFilter] = useState<number | undefined>(undefined);
    const [keyword, setKeyword] = useState('');
    const [selectedIds, setSelectedIds] = useState<number[]>([]);

    const fetchComments = useCallback(
        async (pageVal: number) => {
            setLoading(true);
            try {
                const result = await commentService.getCommentsToAudit(pageVal, PAGE_SIZE, {
                    status: statusFilter,
                    keyword: keyword.trim() || undefined,
                });
                setComments(result.list);
                setTotal(result.total);
                setSelectedIds([]);
            } catch (error) {
                message.error(getApiErrorMessage(error, '加载评论失败'));
            } finally {
                setLoading(false);
            }
        },
        [statusFilter, keyword, message]
    );

    useEffect(() => {
        void fetchComments(page);
    }, [page, fetchComments]);

    const handleVisibility = async (comment: Comment, visible: boolean) => {
        try {
            await commentService.auditComment(comment.id, visible);
            message.success(visible ? '评论已显示' : '评论已隐藏');
            await fetchComments(page);
        } catch (error) {
            message.error(getApiErrorMessage(error, '审核操作失败'));
        }
    };

    const handleDelete = (comment: Comment) => {
        modal.confirm({
            title: '确认删除这条评论吗？',
            content: '删除后无法恢复，相关点赞记录也会一并清理。',
            okText: '删除',
            okButtonProps: { danger: true },
            cancelText: '取消',
            onOk: async () => {
                try {
                    await commentService.deleteCommentAdmin(comment.id);
                    message.success('评论已删除');
                    if (comments.length === 1 && page > 1) {
                        setPage(page - 1);
                    } else {
                        await fetchComments(page);
                    }
                } catch (error) {
                    message.error(getApiErrorMessage(error, '删除评论失败'));
                }
            },
        });
    };

    const handleBatchVisibility = (visible: boolean) => {
        if (selectedIds.length === 0) {
            message.warning('请先选择要操作的评论');
            return;
        }
        modal.confirm({
            title: `确认批量${visible ? '显示' : '隐藏'} ${selectedIds.length} 条评论吗？`,
            okText: '确认',
            cancelText: '取消',
            onOk: async () => {
                try {
                    await commentService.batchAuditComments(selectedIds, visible);
                    message.success(`已批量${visible ? '显示' : '隐藏'}评论`);
                    await fetchComments(page);
                } catch (error) {
                    message.error(getApiErrorMessage(error, '批量操作失败'));
                }
            },
        });
    };

    const toggleSelected = (commentId: number, checked: boolean) => {
        setSelectedIds((prev) =>
            checked ? [...prev, commentId] : prev.filter((id) => id !== commentId)
        );
    };

    const renderActions = (comment: Comment) => (
        <Space wrap size={[8, 8]}>
            {comment.status === 1 ? (
                <Button
                    className="comment-hide-btn"
                    icon={<CloseOutlined />}
                    onClick={() => void handleVisibility(comment, false)}
                >
                    隐藏
                </Button>
            ) : (
                <Button
                    className="comment-show-btn"
                    type="primary"
                    icon={<CheckOutlined />}
                    onClick={() => void handleVisibility(comment, true)}
                >
                    显示
                </Button>
            )}
            <Button
                className="comment-delete-btn"
                danger
                icon={<DeleteOutlined />}
                onClick={() => handleDelete(comment)}
            >
                删除
            </Button>
        </Space>
    );

    const statusTag = (status: number) => (
        <Tag color={status === 1 ? 'success' : 'error'}>
            {status === 1 ? '已通过' : '已隐藏'}
        </Tag>
    );

    const columns: ColumnsType<Comment> = [
        { title: 'ID', dataIndex: 'id', key: 'id', width: 64 },
        {
            title: '用户 ID',
            dataIndex: 'user_id',
            key: 'user_id',
            width: 90,
            render: (value: number) => `#${value}`,
        },
        {
            title: '番剧 ID',
            dataIndex: 'anime_id',
            key: 'anime_id',
            width: 90,
            render: (value: number) => `#${value}`,
        },
        {
            title: '内容',
            dataIndex: 'content',
            key: 'content',
            ellipsis: { showTitle: false },
            render: (content: string) => (
                <Tooltip placement="topLeft" title={content}>
                    {content}
                </Tooltip>
            ),
        },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            width: 100,
            render: (status: number) => statusTag(status),
        },
        {
            title: '创建时间',
            dataIndex: 'created_at',
            key: 'created_at',
            width: 170,
            render: (value: string) => formatTime(value),
        },
        {
            title: '操作',
            key: 'action',
            width: 190,
            render: (_: unknown, record: Comment) => renderActions(record),
        },
    ];

    const rowSelection: TableProps<Comment>['rowSelection'] = {
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys.map((key) => Number(key))),
    };

    return (
        <div>
            <div className="admin-page-header">
                <h2 style={{ color: token.colorTextHeading }}>评论审核</h2>
            </div>

            <div className="admin-toolbar">
                <Select
                    allowClear
                    placeholder="评论状态"
                    value={statusFilter}
                    onChange={(value) => {
                        setStatusFilter(value);
                        setPage(1);
                    }}
                    style={{ width: 130 }}
                    options={[
                        { value: 1, label: '已通过' },
                        { value: 0, label: '已隐藏' },
                    ]}
                />
                <Input.Search
                    placeholder="搜索评论内容"
                    allowClear
                    onSearch={(value) => {
                        setKeyword(value.trim());
                        setPage(1);
                    }}
                    style={{ width: 220 }}
                />
                <Button
                    className="comment-batch-hide-btn"
                    disabled={selectedIds.length === 0}
                    onClick={() => handleBatchVisibility(false)}
                >
                    批量隐藏{selectedIds.length > 0 ? ` (${selectedIds.length})` : ''}
                </Button>
                <Button
                    className="comment-batch-show-btn"
                    disabled={selectedIds.length === 0}
                    onClick={() => handleBatchVisibility(true)}
                >
                    批量显示
                </Button>
            </div>

            {isMobile ? (
                <>
                    <div className="admin-mobile-list">
                        {comments.map((comment) => (
                            <div
                                key={comment.id}
                                className="admin-mobile-card"
                                style={{
                                    backgroundColor: token.colorBgContainer,
                                    borderColor: token.colorBorderSecondary,
                                }}
                            >
                                <div className="admin-mobile-card-head">
                                    <Checkbox
                                        checked={selectedIds.includes(comment.id)}
                                        onChange={(event) => toggleSelected(comment.id, event.target.checked)}
                                        aria-label={`选择评论 ${comment.id}`}
                                    />
                                    <div className="admin-mobile-card-main">
                                        <div className="admin-mobile-card-title">
                                            用户 #{comment.user_id} · 番剧 #{comment.anime_id}
                                        </div>
                                        <div className="admin-mobile-card-meta">
                                            {statusTag(comment.status)}
                                            <span>{formatTime(comment.created_at)}</span>
                                        </div>
                                    </div>
                                </div>
                                <p className="admin-mobile-card-content">{comment.content}</p>
                                <div className="admin-mobile-card-actions">{renderActions(comment)}</div>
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
                        dataSource={comments}
                        rowKey="id"
                        loading={loading}
                        rowSelection={rowSelection}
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
        </div>
    );
};

export default CommentAudit;
