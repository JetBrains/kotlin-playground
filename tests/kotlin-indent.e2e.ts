import { expect, test } from '@playwright/test';

import { prepareNetwork } from './utils';
import { gotoHtmlWidget } from './utils/server/playground';

for (const { name, html, expected } of [
  {
    name: 'Kotlin constructor parentheses',
    html: '<code>class Question&lt;Type&gt;()</code>',
    expected: 'class Question<Type>(\n    x\n)',
  },
  {
    name: 'Kotlin parentheses with custom indentation',
    html: '<code indent="2">class Question()</code>',
    expected: 'class Question(\n  x\n)',
  },
  {
    name: 'Kotlin function braces',
    html: '<code>fun example() {}</code>',
    expected: 'fun example() {\n    x\n}',
  },
]) {
  test(`Enter between ${name}`, async ({ page, baseURL }) => {
    await prepareNetwork(page, baseURL);
    await gotoHtmlWidget(page, { selector: 'code' }, html);

    const editor = page.locator('.CodeMirror');
    await editor.locator('.CodeMirror-line').click();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Enter');
    await page.keyboard.type('x');

    const value = await editor.evaluate((node) => {
      const wrapper = node as HTMLElement & {
        CodeMirror: { getValue(): string };
      };
      return wrapper.CodeMirror.getValue();
    });
    expect(value).toBe(expected);
  });
}
