import { expect, test } from '@playwright/test';
import {
    API_BASE_URL,
    collectBrowserErrors,
    expectNoHorizontalOverflow,
    expectTouchTarget,
    loginViaUi,
    openAdminNav,
} from './helpers';

async function readDashboardStats(page: import('@playwright/test').Page): Promise<Record<string, string>> {
    const pairs = await page.evaluate(() =>
        Array.from(document.querySelectorAll('.ant-statistic')).map((node) => ({
            title: (node.querySelector('.ant-statistic-title')?.textContent || '').trim(),
            value: (node.querySelector('.ant-statistic-content-value')?.textContent || '').trim(),
        }))
    );
    return Object.fromEntries(pairs.map((pair) => [pair.title, pair.value]));
}

test.describe('管理后台', () => {
    test('仪表盘展示真实统计且无虚假指标（TC-32）', async ({ page, request }, testInfo) => {
        const errors = collectBrowserErrors(page);
        const isMobile = testInfo.project.name === 'mobile';

        const loginResponse = await request.post(`${API_BASE_URL}/auth/login`, {
            data: { username: 'admin', password: 'Admin@123456' },
        });
        expect(loginResponse.ok()).toBeTruthy();
        const adminToken = (await loginResponse.json()).data.token as string;
        const headers = { Authorization: `Bearer ${adminToken}` };
        const total = async (path: string) => {
            const response = await request.get(`${API_BASE_URL}${path}`, { headers });
            expect(response.ok()).toBeTruthy();
            return (await response.json()).data.total as number;
        };
        const expected = {
            番剧总数: await total('/animes?page=1&size=1'),
            连载中: await total('/animes?page=1&size=1&status=1'),
            已完结: await total('/animes?page=1&size=1&status=2'),
            用户总数: await total('/admin/users?page=1&size=1'),
            正常: await total('/admin/users?page=1&size=1&status=1'),
            禁用: await total('/admin/users?page=1&size=1&status=0'),
            评论总数: await total('/admin/comments?page=1&size=1'),
        };

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await loginViaUi(page, 'admin', 'Admin@123456');
        await page.goto('/admin');
        await expect(page.locator('.admin-dashboard-card').first()).toBeVisible();

        await expect
            .poll(async () => (await readDashboardStats(page))['番剧总数'])
            .toBe(String(expected.番剧总数));
        const stats = await readDashboardStats(page);
        expect(stats['番剧总数']).toBe(String(expected.番剧总数));
        expect(stats['用户总数']).toBe(String(expected.用户总数));
        expect(stats['评论总数']).toBe(String(expected.评论总数));
        expect(stats['已完结番剧']).toBe(String(expected.已完结));
        expect(stats['连载中']).toBe(String(expected.连载中));
        expect(stats['已完结']).toBe(String(expected.已完结));
        expect(stats['正常']).toBe(String(expected.正常));
        expect(stats['禁用']).toBe(String(expected.禁用));

        const bodyText = await page.locator('body').innerText();
        expect(bodyText).not.toContain('总浏览量');
        expect(bodyText).not.toContain('系统健康');
        expect(bodyText).not.toContain('99.9%');
        await expectNoHorizontalOverflow(page);

        if (isMobile) {
            const menuButton = page.locator('[aria-label="打开管理菜单"]');
            await expect(menuButton).toBeVisible();
            await expectTouchTarget(menuButton);
            await expect(page.locator('.admin-sider')).toBeHidden();
        }

        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });

    test('手机端管理后台应急操作：禁用/启用用户、隐藏/删除评论（TC-30）', async ({ page, request }, testInfo) => {
        test.skip(testInfo.project.name !== 'mobile', 'TC-30 runs on the mobile project');
        const errors = collectBrowserErrors(page);
        const suffix = Date.now().toString().slice(-7);
        const username = `adm_${suffix}`;
        const password = 'Adm@123456';

        const registerResponse = await request.post(`${API_BASE_URL}/auth/register`, {
            data: { username, password },
        });
        expect(registerResponse.ok()).toBeTruthy();
        const registered = await registerResponse.json();
        const targetToken = registered.data.token as string;
        const authHeaders = { Authorization: `Bearer ${targetToken}` };

        const followResponse = await request.post(`${API_BASE_URL}/collections`, {
            headers: authHeaders,
            data: { animeId: 1 },
        });
        expect(followResponse.ok()).toBeTruthy();
        const commentContent = `e2e审核评论_${suffix}`;
        const commentResponse = await request.post(`${API_BASE_URL}/comments`, {
            headers: authHeaders,
            data: { animeId: 1, content: commentContent },
        });
        expect(commentResponse.ok()).toBeTruthy();

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await loginViaUi(page, 'admin', 'Admin@123456');
        await page.goto('/admin');
        await expect(page.locator('.admin-dashboard-card').first()).toBeVisible();

        // User management on mobile: disable, then enable.
        await page.locator('[aria-label="打开管理菜单"]').click();
        await page.locator('.admin-drawer .ant-menu-item', { hasText: '用户管理' }).click();
        await expect(page).toHaveURL(/\/admin\/users$/);
        await expect(page.locator('.admin-mobile-card', { hasText: username })).toBeVisible();
        await expectTouchTarget(page.locator('.admin-mobile-card', { hasText: username }).locator('.user-status-btn'));
        await page.locator('.admin-mobile-card', { hasText: username }).locator('.user-status-btn').click();
        await expect(
            page.locator('.admin-mobile-card', { hasText: username }).locator('.user-status-btn')
        ).toContainText(/启\s*用/);
        await expect(page.locator('.admin-mobile-card', { hasText: username })).toContainText('禁用');
        await page.locator('.admin-mobile-card', { hasText: username }).locator('.user-status-btn').click();
        await expect(
            page.locator('.admin-mobile-card', { hasText: username }).locator('.user-status-btn')
        ).toContainText(/禁\s*用/);
        await expect(page.locator('.admin-mobile-card', { hasText: username })).toContainText('正常');
        await expectNoHorizontalOverflow(page);

        // Comment audit on mobile: hide, then delete.
        await page.locator('[aria-label="打开管理菜单"]').click();
        await page.locator('.admin-drawer .ant-menu-item', { hasText: '评论审核' }).click();
        await expect(page).toHaveURL(/\/admin\/comments$/);
        const commentCard = page.locator('.admin-mobile-card', { hasText: commentContent });
        await expect(commentCard).toBeVisible();
        await expectTouchTarget(commentCard.locator('.comment-hide-btn'));
        await commentCard.locator('.comment-hide-btn').click();
        await expect(page.locator('.admin-mobile-card', { hasText: commentContent })).toContainText('已隐藏');
        await page
            .locator('.admin-mobile-card', { hasText: commentContent })
            .locator('.comment-delete-btn')
            .click();
        const confirmButtons = page.locator('.ant-modal-confirm-btns .ant-btn');
        await confirmButtons.last().click();
        await expect(page.locator('.admin-mobile-card', { hasText: commentContent })).toHaveCount(0);
        await expectNoHorizontalOverflow(page);

        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });

    test('管理员重置用户密码并调整角色（TC-22 UI）', async ({ page, request }, testInfo) => {
        const errors = collectBrowserErrors(page);
        const isMobile = testInfo.project.name === 'mobile';
        const suffix = `${testInfo.project.name}_${Date.now().toString().slice(-6)}`;
        const username = `adm_pwd_${suffix}`;
        const originalPassword = 'Adm@123456';
        const newPassword = 'Reset@123456';

        const registerResponse = await request.post(`${API_BASE_URL}/auth/register`, {
            data: { username, password: originalPassword },
        });
        expect(registerResponse.ok()).toBeTruthy();

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await loginViaUi(page, 'admin', 'Admin@123456');
        await page.goto('/admin');
        await expect(page.locator('.admin-dashboard-card').first()).toBeVisible();
        await openAdminNav(page, testInfo.project.name, '用户管理');
        await expect(page).toHaveURL(/\/admin\/users$/);

        const userLocator = () =>
            isMobile
                ? page.locator('.admin-mobile-card', { hasText: username })
                : page.locator('.ant-table-tbody tr.ant-table-row', { hasText: username });
        await expect(userLocator()).toBeVisible();

        await userLocator().locator('.user-reset-btn').click();
        const modal = page.locator('.ant-modal-container');
        await modal.waitFor({ state: 'visible' });
        await modal.locator('input[type="password"]').fill(newPassword);
        await modal.locator('.ant-modal-footer .ant-btn-primary').click();
        await expect(page.locator('.ant-message-success', { hasText: '重置' })).toBeVisible();
        await modal.waitFor({ state: 'hidden' });

        await userLocator().locator('.user-role-btn').click();
        const confirmButtons = page.locator('.ant-modal-confirm-btns .ant-btn');
        await confirmButtons.last().click();
        await expect(userLocator()).toContainText('管理员');

        const newPasswordLogin = await request.post(`${API_BASE_URL}/auth/login`, {
            data: { username, password: newPassword },
        });
        expect(newPasswordLogin.ok()).toBeTruthy();
        expect((await newPasswordLogin.json()).code).toBe(200);

        const adminLogin = await request.post(`${API_BASE_URL}/auth/login`, {
            data: { username: 'admin', password: 'Admin@123456' },
        });
        const adminToken = (await adminLogin.json()).data.token as string;
        const userSearch = await request.get(
            `${API_BASE_URL}/admin/users?page=1&size=10&username=${encodeURIComponent(username)}`,
            { headers: { Authorization: `Bearer ${adminToken}` } }
        );
        const userSearchJson = await userSearch.json();
        expect(userSearchJson.data.records).toHaveLength(1);
        expect(userSearchJson.data.records[0].role).toBe(1);

        await expectNoHorizontalOverflow(page);
        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });
});
