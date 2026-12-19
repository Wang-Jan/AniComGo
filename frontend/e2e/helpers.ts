import { expect, type Page } from '@playwright/test';

export const API_BASE_URL = process.env.E2E_API_BASE_URL || 'http://127.0.0.1:8080';

export function collectBrowserErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(`console: ${message.text().slice(0, 240)}`);
        }
    });
    return errors;
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
    await page.waitForTimeout(150);
    const info = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
        bodyScrollWidth: document.body.scrollWidth,
    }));
    expect(info.scrollWidth, `horizontal overflow: ${JSON.stringify(info)}`).toBeLessThanOrEqual(
        info.clientWidth + 1
    );
    expect(info.bodyScrollWidth, `body overflow: ${JSON.stringify(info)}`).toBeLessThanOrEqual(
        info.clientWidth + 1
    );
}

export async function expectTouchTarget(locator: ReturnType<Page['locator']>, minHeight = 44): Promise<void> {
    const box = await locator.boundingBox();
    expect(box, 'touch target must be visible').not.toBeNull();
    expect(box!.height, 'touch target height').toBeGreaterThanOrEqual(minHeight);
}

export async function loginViaUi(page: Page, username: string, password: string): Promise<void> {
    await page.locator('.site-header-actions .ant-btn:visible', { hasText: /登\s*录/ }).click();
    await page.locator('#auth_form_username').waitFor({ state: 'visible' });
    await page.locator('#auth_form_username').fill(username);
    await page.locator('#auth_form_password').fill(password);
    await page.locator('.ant-modal button[type="submit"]').click();
    await page.locator('.ant-modal').waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
    await page.locator('.avatar-button').waitFor({ state: 'visible', timeout: 15_000 });
}

export async function registerViaUi(page: Page, username: string, password: string): Promise<void> {
    await page.locator('.site-header-actions .ant-btn:visible', { hasText: /登\s*录/ }).click();
    await page.locator('#auth_form_username').waitFor({ state: 'visible' });
    await page.getByText('立即注册').click();
    await page.locator('#auth_form_username').fill(username);
    await page.locator('#auth_form_password').fill(password);
    await page.locator('#auth_form_confirmPassword').fill(password);
    await page.locator('.ant-modal button[type="submit"]').click();
    await page.locator('.ant-modal').waitFor({ state: 'hidden', timeout: 15_000 }).catch(() => {});
    await page.locator('.avatar-button').waitFor({ state: 'visible', timeout: 15_000 });
}

export async function openNav(page: Page, projectName: string, label: string): Promise<void> {
    if (projectName === 'mobile') {
        await page.locator('[aria-label="打开导航菜单"]').click();
        const item = page.locator('.ant-drawer .ant-menu-item', { hasText: label });
        await item.waitFor({ state: 'visible' });
        await item.click();
    } else if (label === '个人中心' || label === '管理后台') {
        await page.locator('.avatar-button').click();
        const menuItem = page.locator('.ant-dropdown-menu-item', { hasText: label });
        await menuItem.waitFor({ state: 'visible' });
        await menuItem.click();
    } else {
        await page.locator('.site-nav-menu .ant-menu-item', { hasText: label }).click();
    }
}

export async function openAdminNav(page: Page, projectName: string, label: string): Promise<void> {
    if (projectName === 'mobile') {
        await page.locator('[aria-label="打开管理菜单"]').click();
        const item = page.locator('.admin-drawer .ant-menu-item', { hasText: label });
        await item.waitFor({ state: 'visible' });
        await item.click();
    } else {
        await page.locator('.admin-sider .ant-menu-item', { hasText: label }).click();
    }
}
