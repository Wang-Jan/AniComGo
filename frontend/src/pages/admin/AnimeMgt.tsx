import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    App,
    Button,
    Drawer,
    Form,
    Image,
    Input,
    InputNumber,
    Modal,
    Pagination,
    Select,
    Space,
    Table,
    Tag as AntTag,
    Upload,
    theme,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { UploadFile, UploadProps } from 'antd/es/upload/interface';
import { DeleteOutlined, EditOutlined, InboxOutlined, PlusOutlined } from '@ant-design/icons';
import type { Anime } from '../../data/Model';
import animeService from '../../services/animeService';
import fileService from '../../services/fileService';
import { getApiErrorMessage } from '../../services/apiTypes';
import { useIsMobile } from '../../utils/useIsMobile';

interface AnimeFormValues {
    title: string;
    total_episodes: number;
    rating: number;
    status: number;
    tags?: string[];
    studios?: string[];
    description?: string;
}

const PAGE_SIZE = 10;

const AnimeMgt: React.FC = () => {
    const { token } = theme.useToken();
    const { message, modal } = App.useApp();
    const isMobile = useIsMobile();

    const [animes, setAnimes] = useState<Anime[]>([]);
    const [loading, setLoading] = useState(false);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);

    const [formOpen, setFormOpen] = useState(false);
    const [editingAnime, setEditingAnime] = useState<Anime | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [fileList, setFileList] = useState<UploadFile[]>([]);
    const [form] = Form.useForm<AnimeFormValues>();

    const fetchAnimes = useCallback(
        async (currentPage: number) => {
            setLoading(true);
            try {
                const result = await animeService.getAnimes(currentPage, PAGE_SIZE);
                setAnimes(result.list);
                setTotal(result.total);
            } catch (error) {
                message.error(getApiErrorMessage(error, '获取番剧列表失败'));
            } finally {
                setLoading(false);
            }
        },
        [message]
    );

    useEffect(() => {
        void fetchAnimes(page);
    }, [page, fetchAnimes]);

    useEffect(() => {
        if (!formOpen) return;
        if (editingAnime) {
            form.setFieldsValue({
                title: editingAnime.title,
                total_episodes: editingAnime.total_episodes,
                rating: editingAnime.rating,
                status: editingAnime.status,
                tags: editingAnime.tags.map((tag) => tag.name),
                studios: editingAnime.studios.map((studio) => studio.name),
                description: editingAnime.description || '',
            });
        } else {
            form.resetFields();
        }
    }, [formOpen, editingAnime, form]);

    const tagOptions = useMemo(
        () =>
            Array.from(new Set(animes.flatMap((anime) => anime.tags.map((tag) => tag.name))))
                .sort()
                .map((name) => ({ label: name, value: name })),
        [animes]
    );
    const studioOptions = useMemo(
        () =>
            Array.from(new Set(animes.flatMap((anime) => anime.studios.map((studio) => studio.name))))
                .sort()
                .map((name) => ({ label: name, value: name })),
        [animes]
    );

    const openCreate = () => {
        setEditingAnime(null);
        setFileList([]);
        setFormOpen(true);
    };

    const openEdit = (record: Anime) => {
        setEditingAnime(record);
        setFileList(
            record.poster_url
                ? [{ uid: '-1', name: 'poster.jpg', status: 'done', url: record.poster_url }]
                : []
        );
        setFormOpen(true);
    };

    const handleUploadChange: UploadProps['onChange'] = ({ fileList: newList }) => {
        setFileList(newList.slice(-1));
    };

    const handleSave = async () => {
        try {
            const values = await form.validateFields();
            if (fileList.length === 0) {
                message.warning('请上传海报图片');
                return;
            }
            setSubmitting(true);

            let posterUrl = editingAnime?.poster_url || '';
            const file = fileList[0];
            if (file.originFileObj) {
                posterUrl = await fileService.uploadImage(file.originFileObj as File, 'poster');
            } else if (file.url) {
                posterUrl = file.url;
            }

            const payload: Partial<Anime> = {
                title: values.title.trim(),
                poster_url: posterUrl,
                total_episodes: values.total_episodes,
                rating: values.rating,
                status: values.status,
                description: values.description || '',
                tags: (values.tags || []).map((name) => ({ id: 0, name })),
                studios: (values.studios || []).map((name) => ({ id: 0, name })),
                release_date: editingAnime?.release_date || undefined,
            };

            if (editingAnime) {
                await animeService.updateAnime(editingAnime.id, payload);
                message.success('更新成功');
                setFormOpen(false);
                await fetchAnimes(page);
            } else {
                await animeService.createAnime(payload);
                message.success('添加成功');
                setFormOpen(false);
                if (page !== 1) {
                    setPage(1);
                } else {
                    await fetchAnimes(1);
                }
            }
        } catch (error) {
            if (error && typeof error === 'object' && 'errorFields' in error) {
                return;
            }
            message.error(getApiErrorMessage(error, '保存失败'));
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = (record: Anime) => {
        modal.confirm({
            title: `确认删除《${record.title}》吗？`,
            content: '若该番剧存在追番或评论记录将无法删除，删除后无法恢复。',
            okText: '删除',
            okButtonProps: { danger: true },
            cancelText: '取消',
            onOk: async () => {
                try {
                    await animeService.deleteAnime(record.id);
                    message.success('删除成功');
                    await fetchAnimes(page);
                } catch (error) {
                    message.error(getApiErrorMessage(error, '删除失败'));
                }
            },
        });
    };

    const renderActions = (record: Anime) => (
        <Space wrap size={[8, 8]}>
            <Button
                className="anime-edit-btn"
                icon={<EditOutlined />}
                onClick={() => openEdit(record)}
            >
                编辑
            </Button>
            <Button
                className="anime-delete-btn"
                icon={<DeleteOutlined />}
                danger
                onClick={() => handleDelete(record)}
            >
                删除
            </Button>
        </Space>
    );

    const statusTag = (status: number) => (
        <AntTag color={status === 2 ? 'success' : 'processing'}>
            {status === 2 ? '已完结' : '连载中'}
        </AntTag>
    );

    const columns: ColumnsType<Anime> = [
        {
            title: '海报',
            dataIndex: 'poster_url',
            key: 'poster_url',
            width: 80,
            render: (url: string) => (
                <Image
                    src={url}
                    alt="poster"
                    width={48}
                    height={64}
                    preview={false}
                    style={{ objectFit: 'cover', borderRadius: 6 }}
                />
            ),
        },
        { title: '标题', dataIndex: 'title', key: 'title' },
        {
            title: '标签',
            key: 'tags',
            render: (_: unknown, record: Anime) => (
                <Space wrap size={[4, 4]}>
                    {record.tags.map((tag) => (
                        <AntTag key={tag.id} color="magenta" variant="filled">
                            {tag.name}
                        </AntTag>
                    ))}
                </Space>
            ),
        },
        { title: '集数', dataIndex: 'total_episodes', key: 'total_episodes', width: 80 },
        { title: '评分', dataIndex: 'rating', key: 'rating', width: 80 },
        {
            title: '状态',
            dataIndex: 'status',
            key: 'status',
            width: 100,
            render: (status: number) => statusTag(status),
        },
        {
            title: '操作',
            key: 'action',
            width: 190,
            render: (_: unknown, record: Anime) => renderActions(record),
        },
    ];

    const formContent = (
        <Form
            form={form}
            layout="vertical"
            initialValues={{ status: 1, rating: 0, total_episodes: 12, tags: [], studios: [] }}
        >
            <Form.Item
                name="title"
                label="标题"
                rules={[
                    { required: true, message: '请输入番剧标题' },
                    { max: 100, message: '标题长度不能超过 100 个字符' },
                ]}
            >
                <Input placeholder="请输入番剧标题" />
            </Form.Item>

            <Form.Item label="海报图片" required>
                <Upload.Dragger
                    name="file"
                    listType="picture"
                    maxCount={1}
                    accept="image/jpeg,image/png,image/webp"
                    fileList={fileList}
                    onChange={handleUploadChange}
                    beforeUpload={() => false}
                    onRemove={() => setFileList([])}
                >
                    <p className="ant-upload-drag-icon">
                        <InboxOutlined />
                    </p>
                    <p className="ant-upload-text">点击或拖拽上传海报</p>
                    <p className="ant-upload-hint">支持 JPG / PNG / WebP，单张不超过 2MB</p>
                </Upload.Dragger>
            </Form.Item>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                <Form.Item
                    name="total_episodes"
                    label="集数"
                    rules={[{ required: true, message: '请输入集数' }]}
                    style={{ flex: '1 1 120px' }}
                >
                    <InputNumber min={0} max={100000} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item
                    name="rating"
                    label="评分"
                    rules={[{ required: true, message: '请输入评分' }]}
                    style={{ flex: '1 1 120px' }}
                >
                    <InputNumber min={0} max={5} step={0.1} style={{ width: '100%' }} />
                </Form.Item>
                <Form.Item
                    name="status"
                    label="状态"
                    rules={[{ required: true, message: '请选择状态' }]}
                    style={{ flex: '1 1 120px' }}
                >
                    <Select
                        options={[
                            { value: 1, label: '连载中' },
                            { value: 2, label: '已完结' },
                        ]}
                    />
                </Form.Item>
            </div>

            <Form.Item name="tags" label="标签">
                <Select mode="tags" placeholder="输入标签后回车，如：日常、音乐" options={tagOptions} />
            </Form.Item>

            <Form.Item name="studios" label="制作公司">
                <Select mode="tags" placeholder="输入制作公司后回车，如：MAPPA" options={studioOptions} />
            </Form.Item>

            <Form.Item name="description" label="简介">
                <Input.TextArea rows={4} maxLength={1000} showCount placeholder="请输入剧情简介" />
            </Form.Item>
        </Form>
    );

    return (
        <div>
            <div className="admin-page-header">
                <h2 style={{ color: token.colorTextHeading }}>番剧管理</h2>
                <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
                    添加番剧
                </Button>
            </div>

            {isMobile ? (
                <>
                    <div className="admin-mobile-list">
                        {animes.map((record) => (
                            <div
                                key={record.id}
                                className="admin-mobile-card"
                                style={{
                                    backgroundColor: token.colorBgContainer,
                                    borderColor: token.colorBorderSecondary,
                                }}
                            >
                                <div className="admin-mobile-card-head">
                                    <img
                                        className="admin-card-poster"
                                        src={record.poster_url}
                                        alt={record.title}
                                    />
                                    <div className="admin-mobile-card-main">
                                        <div className="admin-mobile-card-title">{record.title}</div>
                                        <div className="admin-mobile-card-meta">
                                            {statusTag(record.status)}
                                            <span>评分 {record.rating}</span>
                                            <span>共 {record.total_episodes} 话</span>
                                        </div>
                                        <div className="admin-mobile-card-meta">
                                            {record.tags.map((tag) => (
                                                <AntTag key={tag.id} color="magenta" variant="filled">
                                                    {tag.name}
                                                </AntTag>
                                            ))}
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
                        dataSource={animes}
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

            {isMobile ? (
                <Drawer
                    title={editingAnime ? '编辑番剧' : '添加番剧'}
                    placement="right"
                    size="100%"
                    open={formOpen}
                    onClose={() => setFormOpen(false)}
                    forceRender
                    footer={
                        <div className="admin-form-actions">
                            <Button onClick={() => setFormOpen(false)}>取消</Button>
                            <Button type="primary" loading={submitting} onClick={() => void handleSave()}>
                                保存
                            </Button>
                        </div>
                    }
                >
                    {formContent}
                </Drawer>
            ) : (
                <Modal
                    title={editingAnime ? '编辑番剧' : '添加番剧'}
                    open={formOpen}
                    onOk={() => void handleSave()}
                    confirmLoading={submitting}
                    onCancel={() => setFormOpen(false)}
                    okText="保存"
                    cancelText="取消"
                    width={680}
                    forceRender
                    destroyOnHidden
                >
                    {formContent}
                </Modal>
            )}
        </div>
    );
};

export default AnimeMgt;
