import { expect, test } from '@playwright/test';
import path from 'node:path';
import {
    collectBrowserErrors,
    expectNoHorizontalOverflow,
    expectTouchTarget,
    openNav,
    registerViaUi,
} from './helpers';

test.describe('用户端核心流程', () => {
    test('首页、本季新番、搜索与详情双端可用且无横向溢出（TC-28/TC-29）', async ({ page }, testInfo) => {
        const errors = collectBrowserErrors(page);
        const isMobile = testInfo.project.name === 'mobile';

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await expect(page.locator('.anime-card')).toHaveCount(5);
        await expectNoHorizontalOverflow(page);

        if (isMobile) {
            const menuButton = page.locator('[aria-label="打开导航菜单"]');
            await expect(menuButton).toBeVisible();
            await expectTouchTarget(menuButton);
            await expect(page.locator('.site-nav-menu')).toBeHidden();
        }

        await openNav(page, testInfo.project.name, '本季新番');
        await expect(page).toHaveURL(/\/season$/);
        await expect(page.locator('.anime-card')).toHaveCount(5);
        await expect(page.getByRole('heading', { name: /番剧放送表/ })).toBeVisible();
        await expectNoHorizontalOverflow(page);

        if (isMobile) {
            await page.locator('button[aria-label="搜索番剧"]').click();
            await expect(page).toHaveURL(/\/search$/);
            await page.locator('.page-container .ant-input-search input').fill('芙莉莲');
            await page.locator('.page-container .ant-input-search-btn').click();
        } else {
            await page.locator('.site-search input').fill('芙莉莲');
            await page.locator('.site-search input').press('Enter');
        }
        await expect(page).toHaveURL(/\/search\?q=/);
        await expect(page.locator('.anime-card')).toHaveCount(1);
        await expect(page.locator('.anime-card')).toContainText('葬送的芙莉莲');
        await expectNoHorizontalOverflow(page);

        await page.goto('/anime/1');
        await expect(page.locator('.detail-title')).toHaveText('孤独摇滚！');
        await expect(page.locator('body')).toContainText('伊地知星歌');
        await expect(page.locator('body')).toContainText('青山吉能');
        await expect(page.locator('body')).not.toContainText('模拟的更多剧情文本');
        await expectNoHorizontalOverflow(page);

        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });

    test('注册、会话恢复、追番、进度、评论、点赞与个人中心双端可用（TC-01/06/12/13/16/18/28/29）', async ({ page }, testInfo) => {
        const errors = collectBrowserErrors(page);
        const isMobile = testInfo.project.name === 'mobile';
        const suffix = `${testInfo.project.name}_${Date.now().toString().slice(-6)}`;
        const username = `e2e_${suffix}`;
        const password = 'E2e@123456';
        const commentContent = `e2e评论_${suffix}`;

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await registerViaUi(page, username, password);

        // TC-06: refresh keeps the session restored from cookie/localStorage + /auth/me.
        await page.reload();
        await expect(page.locator('.avatar-button')).toBeVisible();
        await expect(page.locator('.site-header-actions .ant-btn:visible', { hasText: /登\s*录/ })).toHaveCount(0);

        // Follow anime 1 from the detail page.
        await page.goto('/anime/1');
        await expect(page.locator('.detail-title')).toHaveText('孤独摇滚！');
        const followButton = page.locator('.detail-follow-btn');
        if (isMobile) {
            await expectTouchTarget(followButton);
        }
        await followButton.click();
        await expect(followButton).toContainText('已追番');

        // Comment requires collection and should be rendered immediately.
        await page.locator('.comment-input-main textarea').fill(commentContent);
        const submitButton = page.locator('.comment-submit-row .ant-btn');
        if (isMobile) {
            await expectTouchTarget(submitButton);
        }
        await submitButton.click();
        const commentItem = page.locator('.comment-item', { hasText: commentContent });
        await expect(commentItem).toBeVisible();

        // Like the new comment.
        const likeAction = commentItem.locator('.comment-action').first();
        if (isMobile) {
            await expectTouchTarget(likeAction);
        }
        await likeAction.click();
        await expect(likeAction).toContainText('1');

        // Watchlist and progress +1.
        await openNav(page, testInfo.project.name, '我的追番');
        await expect(page).toHaveURL(/\/watchlist$/);
        const watchCard = page.locator('.anime-card', { hasText: '孤独摇滚！' });
        await expect(watchCard).toBeVisible();
        await expectNoHorizontalOverflow(page);
        const plusButton = watchCard.locator('.progress-row button');
        if (isMobile) {
            await expectTouchTarget(plusButton);
        }
        await plusButton.click();
        await expect(watchCard).toContainText(/进度:\s*1\s*\/\s*12/);

        // Profile shows the registered user.
        await openNav(page, testInfo.project.name, '个人中心');
        await expect(page).toHaveURL(/\/profile$/);
        await expect(page.locator('.profile-head')).toContainText(username);
        await expectNoHorizontalOverflow(page);

        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });

    test('个人中心上传头像并持久化（TC-07 UI）', async ({ page }, testInfo) => {
        const errors = collectBrowserErrors(page);
        const suffix = `${testInfo.project.name}_${Date.now().toString().slice(-6)}`;
        const username = `ava_${suffix}`;
        const password = 'Ava@123456';
        const posterPath = path.join(process.cwd(), 'public', 'gallery', 'anime', 'frieren.jpg');

        await page.goto('/');
        await expect(page.locator('.anime-card').first()).toBeVisible();
        await registerViaUi(page, username, password);

        await openNav(page, testInfo.project.name, '个人中心');
        await expect(page).toHaveURL(/\/profile$/);
        await expect(page.locator('.profile-head')).toContainText(username);
        await expectNoHorizontalOverflow(page);

        await page.locator('input[type="file"]').setInputFiles(posterPath);
        await expect(page.locator('.profile-avatar-wrap img')).toHaveAttribute(
            'src',
            /\/uploads\/avatar\//,
            { timeout: 15_000 }
        );
        await expect(page.locator('.ant-message-success', { hasText: '头像上传' })).toBeVisible();

        await page.reload();
        await expect(page.locator('.profile-head')).toContainText(username);
        await expect(page.locator('.profile-avatar-wrap img')).toHaveAttribute(
            'src',
            /\/uploads\/avatar\//
        );
        await expectNoHorizontalOverflow(page);
        expect(errors, `browser errors: ${errors.join(' | ')}`).toEqual([]);
    });
});
