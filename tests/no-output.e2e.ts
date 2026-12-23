import { expect, Page, test } from '@playwright/test';
import { prepareNetwork, RouteFulfill } from './utils';
import { closeButton, runButton } from './utils/interactions';
import {
  mockJsLegacyAssets,
  mockRunRequest,
  waitRunRequest,
} from './utils/mocks/compiler';
import {
  LOADER_SELECTOR,
  RESULT_SELECTOR,
  WIDGET_SELECTOR,
} from './utils/selectors';
import { gotoHtmlWidget } from './utils/server/playground';

test.beforeEach(async ({ page, baseURL }) => {
  await prepareNetwork(page, baseURL);
  await mockJsLegacyAssets(page);
});

async function run(page: Page, platform: string, json: RouteFulfill['json']) {
  await gotoHtmlWidget(
    page,
    `<code data-target-platform="${platform}">fun main() {}</code>`,
  );
  await page.addScriptTag({
    content: `
      window.consoleOpens = 0;
      window.KotlinPlayground('code', {
        version: '1.9.20',
        onOpenConsole() { window.consoleOpens++; }
      });
    `,
  });
  const editor = page.locator(WIDGET_SELECTOR);
  const respond = await mockRunRequest(page);
  await Promise.all([waitRunRequest(page), runButton(editor)]);
  await expect(editor.locator(LOADER_SELECTOR)).toBeVisible();
  respond({ json });
  await expect(editor.locator(LOADER_SELECTOR)).toBeHidden();
  return editor.locator(RESULT_SELECTOR);
}

const success: RouteFulfill['json'] = {
  errors: { 'File.kt': [] },
  exception: null,
  text: '',
};
const silentJs = { ...success, jsCode: "''" };
const silentWasm = {
  ...success,
  wasm: 'AGFzbQEAAAA=', // Empty WebAssembly module
  jsCode:
    'export function instantiate() { return WebAssembly.instantiate(window.wasmCode); }',
};

for (const [platform, response] of Object.entries({
  java: success,
  js: silentJs,
  wasm: silentWasm,
})) {
  test(`silent ${platform} run keeps the console open`, async ({ page }) => {
    const result = await run(page, platform, response);
    await expect(result).toBeVisible();
    await expect(result).toHaveText('No output');
    expect(await page.evaluate('window.consoleOpens')).toBe(1);
    await closeButton(page.locator(WIDGET_SELECTOR));
  });
}

test('JVM exceptions appear without "No output"', async ({ page }) => {
  const result = await run(page, 'java', {
    ...success,
    exception: { fullName: 'java.lang.IllegalStateException', stackTrace: [] },
  });
  await expect(result).toContainText('IllegalStateException');
  await expect(result).not.toContainText('No output');
});

test('compiler errors appear without "No output"', async ({ page }) => {
  const result = await run(page, 'java', {
    ...success,
    errors: {
      'File.kt': [{ severity: 'ERROR', message: 'Unresolved reference' }],
    },
  });
  await expect(result).toHaveText('Unresolved reference');
});

test('canvas runs do not need text output', async ({ page }) => {
  const result = await run(page, 'canvas', silentJs);
  await expect(page.locator('.k2js-iframe')).toBeVisible();
  await expect(result).toHaveCount(0);
});
