import { expect, test } from '@playwright/test';
import { resolveLocale } from '../../apps/language';

test('system locale resolves supported regional variants and falls back to English', () => {
  for (const tag of ['zh', 'zh-CN', 'zh-SG', 'zh-Hans-HK']) expect(resolveLocale('system', tag)).toBe('zh-CN');
  for (const tag of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant-CN']) expect(resolveLocale('system', tag)).toBe('zh-HK');
  for (const [tag, expected] of [['de-AT', 'de'], ['fr_CA', 'fr'], ['ja-JP', 'ja'], ['ko-KR', 'ko']] as const) {
    expect(resolveLocale('system', tag)).toBe(expected);
  }
  for (const tag of ['en-US', 'it-IT', '']) expect(resolveLocale('system', tag)).toBe('en');
});

test.use({ locale: 'zh-HK' });
test('General changes the live UI, persists selection and resumes following the system', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  const picker = page.getByRole('combobox');
  await expect(picker).toHaveValue('system');
  await expect(picker.locator('option')).toHaveText(['跟隨系統', 'Deutsch', 'English', 'Français', '日本語', '한국어', '简体中文', '繁體中文']);
  for (const [value, heading, settings] of [
    ['de', 'Allgemein', 'Einstellungen'], ['fr', 'Général', 'Paramètres'],
    ['ja', '一般', '設定'], ['ko', '일반', '설정'],
  ]) {
    await picker.selectOption(value);
    await expect(page.locator('html')).toHaveAttribute('lang', value);
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole('dialog', { name: settings, exact: true })).toBeVisible();
  }
  await page.reload();
  await page.getByRole('button', { name: '설정', exact: true }).click();
  await expect(picker).toHaveValue('ko');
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
  await expect(page.getByLabel('App-Sprache')).toBeVisible();
  await changeSystem('zh-Hant');
  await expect(page.getByLabel('應用程式語言')).toBeVisible();
  await picker.selectOption('zh-HK');
  await changeSystem('en-US');
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-HK');
});

test('regional fonts load offline and cover mixed CJK labels', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  const picker = page.getByRole('combobox');
  for (const [locale, region, sample] of [
    ['ja', 'JP', 'メニュー・設定'], ['ko', 'KR', '한국어 설정'],
    ['zh-CN', 'SC', '简体设置'], ['zh-HK', 'HK', '香港繁體設定'],
  ]) {
    await picker.selectOption(locale);
    const stack = await page.locator('dialog h2').evaluate(el => getComputedStyle(el).fontFamily);
    expect(stack.match(/Noto Sans [A-Z]{2} Variable/g)?.[0]).toBe(`Noto Sans ${region} Variable`);
    // Request the bundled face explicitly even when the host has native fonts.
    const loaded = await page.evaluate(async ([region, sample]) => {
      const faces = await document.fonts.load(`16px "Noto Sans ${region} Variable"`, sample);
      return faces.length > 0 && faces.every(face => face.status === 'loaded');
    }, [region, sample]);
    expect(loaded).toBe(true);
  }
  const missing = await page.locator('dialog h2').evaluate(async el => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 48;
    const ctx = canvas.getContext('2d')!;
    ctx.font = '28px ' + getComputedStyle(el).fontFamily;
    const sample = '设置設定メニュー・한국어';
    await document.fonts.load(ctx.font, sample);
    function glyph(char: string) {
      ctx.clearRect(0, 0, 48, 48);
      ctx.fillText(char, 2, 34);
      return canvas.toDataURL();
    }
    const absent = glyph('\u{10ffff}');
    return [...sample].filter(char => glyph(char) === absent);
  });
  expect(missing).toEqual([]);
});

test('saved zh-TW preference opens Hong Kong Chinese even on an English system', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'en-US' });
  try {
    await page.addInitScript(() => localStorage.setItem('relatlas.ui.language', 'zh-TW'));
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'zh-HK');
    await expect(page.getByRole('button', { name: '新增項目', exact: true })).toBeVisible();
    await page.getByRole('button', { name: '設定', exact: true }).click();
    await expect(page.getByLabel('應用程式語言')).toHaveValue('zh-HK');
  } finally {
    await page.close();
  }
});
