import { expect, test } from '@playwright/test';
import { resolveLocale } from '../../apps/language';

test('system locale respects Chinese script and falls back to English', () => {
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK']) expect(resolveLocale('system', tag)).toBe('zh-CN');
  for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant-CN']) expect(resolveLocale('system', tag)).toBe('zh-TW');
  for (const tag of ['en-US', 'fr-FR', '']) expect(resolveLocale('system', tag)).toBe('en');
});

test.use({ locale: 'zh-HK' });
test('General changes the live UI, persists selection and resumes following the system', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  const picker = page.getByRole('combobox');
  await expect(picker).toHaveValue('system');
  await expect(picker.locator('option')).toHaveText(['跟隨系統', '简体中文', '繁體中文', 'English']);
  await picker.selectOption('en');
  await expect(page.getByRole('heading', { name: 'General' })).toBeVisible();
  await page.getByRole('button', { name: 'Appearance' }).click();
  await expect(page.getByLabel('Font', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await expect(picker).toHaveValue('en');
  await picker.selectOption('zh-CN');
  await expect(page.getByLabel('应用语言')).toBeVisible();
  const changeSystem = (language: string) => page.evaluate(value => {
    Object.defineProperty(navigator, 'language', { value, configurable: true });
    window.dispatchEvent(new Event('languagechange'));
  }, language);
  await changeSystem('de-DE');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN');
  await picker.selectOption('system');
  await expect(page.getByLabel('App language')).toBeVisible();
  await changeSystem('zh-Hant');
  await expect(page.getByLabel('應用程式語言')).toBeVisible();
  await picker.selectOption('zh-TW');
  await changeSystem('en-US');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-TW');
});
