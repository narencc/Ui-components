// Run with a local gallery on port 8000 and Playwright installed.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = require('node:assert/strict');

async function until(check, message, timeout = 8000) {
  const stop = Date.now() + timeout;
  while (!await check()) {
    if (Date.now() >= stop) throw Error(message);
    await new Promise(resolve => setTimeout(resolve, 40));
  }
}

async function cursors({root, part}) {
  const bar = await part('bar').boundingBox();
  const acceptAll = await root.getByRole('button', {name:'Accept all'}).boundingBox();
  assert.ok(acceptAll.x + acceptAll.width <= bar.x + bar.width, 'Accept all is clipped');
  const note = root.getByRole('button', {name: /^Comment from Coder/});
  await note.tap();
  await until(async () => await note.getAttribute('aria-expanded') === 'true', 'Comment did not expand');
  await root.locator('[data-block="title"]').tap();
  await until(async () => await note.getAttribute('aria-expanded') === 'false', 'Outside tap did not dismiss the comment');
  await note.tap();
  const pin = part('pin').filter({has: note.page().getByRole('button', {name: /^Comment from Coder/})});
  await pin.getByRole('button', {name: 'Resolve'}).tap();
  await until(async () => !await note.count(), 'Comment still present');

  const date = part('del').filter({hasText: 'second week of November'});
  await date.tap();
  const dialog = root.getByRole('dialog', {name: 'Suggestion from Coder'});
  await dialog.getByRole('button', {name: 'Reject'}).tap();
  assert.match(await part('code').innerText(), /second week of November/);
  assert.equal(await part('code').locator('del,ins').count(), 0);

  await root.getByRole('tab', {name: 'Table'}).tap();
  await root.getByRole('button', {name: /^Follow Planner/}).tap();
  const following = root.getByRole('button', {name: /^Stop following Planner/});
  assert.equal(await following.getAttribute('aria-pressed'), 'true');
  await following.tap();
  const reviewer = root.getByRole('button', {name: /^Comment from Reviewer/});
  await until(async () => await reviewer.count() && await reviewer.getAttribute('aria-expanded') === 'true', 'Reviewer note did not open');
  const review = part('pin').filter({has: reviewer.page().getByRole('button', {name: /^Comment from Reviewer/})});
  const resolve = review.getByRole('button', {name: 'Resolve'});
  await until(async () => {
    const area = await part('stage').boundingBox(), control = await resolve.boundingBox();
    return control && control.x >= area.x && control.x + control.width <= area.x + area.width;
  }, 'Reviewer action extends beyond the stage');
  await resolve.tap();
  await until(async () => !await reviewer.count(), 'Reviewer note still present');
  const revised = part('ins').filter({hasText: 'Nov 10'});
  await revised.tap();
  await root.getByRole('dialog').getByRole('button', {name: 'Accept', exact: true}).tap();
  assert.match(await root.locator('[data-block="t-3-2"]').innerText(), /Nov 10/);
  assert.equal(await root.locator('[data-block="t-3-2"] del').count(), 0);
  const added = root.locator('[data-block="t-6-3"]');
  await until(async () => (await added.allTextContents()).includes('To do'), 'Second task did not finish typing', 12000);
  assert.equal(await added.getAttribute('data-tone'), 'gray');
  await root.getByRole('tab', {name: 'Doc'}).tap();
  assert.equal(await root.getByRole('tab', {name: 'Doc'}).getAttribute('aria-selected'), 'true');
}

async function board({page, root}) {
  const source = root.locator('[data-task-id=churn]');
  const target = root.locator('[data-agent=writer]');
  const finger = await page.context().newCDPSession(page);
  async function drag(cancel) {
    // Keep both finger endpoints on screen even when the documentation is scrolled.
    await source.evaluate(n => window.scrollBy({top:n.getBoundingClientRect().top-innerHeight*.24, behavior:'instant'}));
    const a = await source.boundingBox(), b = await target.boundingBox();
    const start = {x: a.x + 24, y: a.y + a.height / 2}, end = {x: b.x + 44, y: b.y + 18};
    for (const [element, pt] of [[source, start], [target, end]]) {
      assert.ok(await element.evaluate((n,p) => n.contains(document.elementFromPoint(p.x,p.y)), pt), 'Drag endpoint is covered');
    }
    const send = (type, pt) => finger.send('Input.dispatchTouchEvent', {
      type, touchPoints: pt ? [{...pt, id: 1, radiusX: 4, radiusY: 4}] : []
    });
    await send('touchStart', start);
    for (let i = 1; i <= 10; i++) await send('touchMove', {
      x: start.x + (end.x-start.x)*i/10, y: start.y + (end.y-start.y)*i/10
    });
    await send(cancel ? 'touchCancel' : 'touchEnd');
  }
  await drag(true);
  assert.equal(await source.count(), 1);
  assert.equal(await target.locator('[data-chip-id=churn]').count(), 0);
  await drag(false);
  await target.locator('[data-chip-id=churn]').waitFor({state: 'visible'});
  assert.equal(await source.count(), 0);
  const auto = root.getByRole('switch');
  await auto.tap();
  assert.equal(await auto.getAttribute('aria-checked'), 'true');
  await auto.tap();
  assert.equal(await auto.getAttribute('aria-checked'), 'false');
}

async function voice({page, root, part}) {
  const button = name => root.getByRole('button', {name, exact: true});
  await button('Pause').tap();
  assert.equal((await root.getByRole('status').innerText()).trim(), 'Paused');
  await button('Call settings').tap();
  const option = name => root.getByRole('menuitemcheckbox', {name});
  await option('Show transcript').tap();
  assert.equal(await part('words').isVisible(), false);
  await option('Show transcript').tap();
  assert.equal(await part('words').isVisible(), true);
  await option('600 ms').tap();
  assert.match(await part('bar').getAttribute('aria-label'), /600 ms budget/);
  await button('Call settings').tap();
  await button('Resume').tap();
  await until(async () => (await root.getByRole('status').innerText()).trim() === 'Speaking', 'No speaking turn');
  const marker = root.getByRole('button', {name: /^Answered in 625 ms/});
  // The marker is scrolling. Locator.tap waits for a stationary box.
  const rect = await marker.boundingBox();
  await page.touchscreen.tap(rect.x + rect.width/2, rect.y + rect.height/2);
  await until(async () => await part('tag').first().evaluate(n => +getComputedStyle(n).opacity > .9), 'Latency breakdown did not open');
  await button('Barge in').tap();
  await until(async () => (await root.getByRole('status').innerText()).trim() === 'Listening', 'Call did not return to listening');
}

const demos = {
  'agent-cursors': ['ui-acuc', cursors],
  'delegate-board': ['ui-dbc', board],
  'voice-session': ['ui-vsnc', voice],
};
async function run(browser, slug, width) {
  const [prefix, test] = demos[slug];
  let stageWidth;
  for (const live of [true, false]) {
    const context = await browser.newContext({hasTouch: true, isMobile: true,
      viewport: {width: live ? width : stageWidth, height: 844}});
    try {
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.setDefaultTimeout(9000);
      const base = process.env.GALLERY_URL || 'http://127.0.0.1:8000';
      await page.goto(live ? 'https://www.affectui.com/components/' + slug : base + '/previews/' + slug + '.html');
      const root = page.locator(live ? '#preview .stage__look' : 'main').first();
      const part = key => root.locator(live ? '.' + prefix + '__' + key : '[data-part~="' + prefix + '__' + key + '"]');
      await root.scrollIntoViewIfNeeded();
      if (live) {
        stageWidth = Math.round((await root.boundingBox()).width);
        await page.getByRole('button', {name: 'Reset preview', exact: true}).tap();
      }
      await test({page, root, part});
      if (!live) assert.deepEqual(errors, []);
      console.log(width, slug, live ? 'live' : 'local', 'passed');
    } catch (error) {
      throw new Error([width, slug, live ? 'live' : 'local', error.message].join(' '));
    } finally { await context.close(); }
  }
}
(async () => {
  const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || 'chrome'});
  try {
    for (const width of (process.env.WIDTHS || '320,360,390').split(',').map(Number)) {
      const slugs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(demos);
      for (const result of await Promise.allSettled(slugs.map(slug => run(browser, slug, width)))) {
        if (result.status === 'rejected') { console.error(result.reason.message); process.exitCode = 1; }
      }
    }
  } finally { await browser.close(); }
})();
