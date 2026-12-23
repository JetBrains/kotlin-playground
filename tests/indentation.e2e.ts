import { expect, Page, test } from '@playwright/test';

import { prepareNetwork } from './utils';
import { setSelection } from './utils/interactions';
import { gotoHtmlWidget } from './utils/server/playground';

async function openEditor(page: Page, html: string, column = 0) {
  await gotoHtmlWidget(page, { selector: 'code' }, html);
  const editor = await page
    .locator('.CodeMirror')
    .evaluateHandle((node, ch) => {
      const { CodeMirror } = node as HTMLElement & {
        CodeMirror: {
          focus(): void;
          setCursor(line: number, ch: number): void;
          getValue(): string;
        };
      };
      CodeMirror.focus();
      CodeMirror.setCursor(0, ch);
      return CodeMirror;
    }, column);
  return () => editor.evaluate((cm) => cm.getValue());
}

test.beforeEach(async ({ page, baseURL }) => {
  await prepareNetwork(page, baseURL);
});

test('Tab inserts four spaces at the cursor', async ({ page }) => {
  const value = await openEditor(page, '<code>ab</code>', 1);
  await page.keyboard.press('Tab');
  expect(await value()).toBe('a    b');
});

test('Tab uses the same indent width as Enter', async ({ page }) => {
  const header = 'fun main() {';
  const value = await openEditor(
    page,
    `<code indent="2">${header}\n}</code>`,
    header.length,
  );
  await page.keyboard.press('Enter');
  expect(await value()).toBe('fun main() {\n  \n}');
  await page.keyboard.press('Tab');
  expect(await value()).toBe('fun main() {\n    \n}');
});

test('Tab and Shift-Tab indent and restore selected lines', async ({
  page,
}) => {
  const value = await openEditor(page, '<code indent="2">one\ntwo</code>');
  await setSelection(page, 7);
  await page.keyboard.press('Tab');
  expect(await value()).toBe('  one\n  two');
  await page.keyboard.press('Shift+Tab');
  expect(await value()).toBe('one\ntwo');
});
