import { test, expect } from '@playwright/test';

// Hold-to-talk dictation in the assistant chat (brief ai-assistant-voice-dictation, ADR 181). The browser's speech recognition is replaced by a STUB injected before the page loads: it proves the
// wiring (the gesture, what reaches the question box, what stops it, what is said when it fails), NOT that a real phone hears or transcribes anything. Real recognition on Android Chrome and on
// an iPhone is the owner's device pass (`not run` here). /api is scripted; nothing leaves the machine.
const json = (body, status = 200) => route => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
const me = { ok: true, userId: 'u1', account: { kind: 'session', email: 'boss@example.com', name: 'Boss', isAdmin: true, isPaid: false, plan: 'free' } };
const btn = page => page.getByRole('button', { name: 'Open the assistant' });
const dlg = page => page.getByRole('dialog', { name: 'Assistant' });
const box = page => page.getByLabel('Your question');
const mic = page => page.getByRole('button', { name: /^(Dictate|Stop dictating)$/ });
const calls = page => page.evaluate(() => window.__speech?.calls.slice() ?? null);

/** The stub recogniser: records start, stop and abort, and lets a test say words or fail. `emit([[text, isFinal], ...])` is the whole results list so far, as a browser sends it. */
function stub({ supported, startThrows }) {
  if (!supported) { window.SpeechRecognition = undefined; window.webkitSpeechRecognition = undefined; return; }
  const s = { calls: [], last: null, sent: 0, emit(parts) { const results = parts.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f })); s.last.onresult?.({ resultIndex: 0, results }); }, fail(code) { s.last.onerror?.({ error: code }); s.last.onend?.(); } };
  class Recognition {
    constructor() { s.last = this; s.calls.push('new'); }
    start() { if (startThrows) throw new Error('not allowed to start'); s.calls.push('start'); s.last = this; this.onstart?.(); setTimeout(() => this.onaudiostart?.(), 0); }
    stop() { s.calls.push('stop'); setTimeout(() => this.onend?.(), 0); }
    abort() { s.calls.push('abort'); setTimeout(() => this.onend?.(), 0); }
  }
  window.SpeechRecognition = Recognition; window.webkitSpeechRecognition = Recognition; window.__speech = s;
}

async function open(page, { scheme = 'light', reduce = false, supported = true, startThrows = false, status = {}, sent = [] } = {}) {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await page.addInitScript(() => {
    localStorage.setItem('ironlog:session/admin', 'true');
    for (const k of ['hidetip', 'hidelocal', 'hideprogramguide']) localStorage.setItem('ironlog:' + k, '1');
    localStorage.setItem('ironlog:flag:apiSync', 'true');
    localStorage.setItem('ironlog:session/known', 'true');
    localStorage.setItem('ironlog:assistant-consent', '{"v":1}');
  });
  await page.addInitScript(stub, { supported, startThrows });
  await page.route('**/api/**', json({ ok: false }, 401));
  await page.route('**/api/sync*', json({ rows: [], cursor: '0', more: false }));
  await page.route('**/api/me', json(me));
  await page.route('**/api/assistant/status', json({ ok: true, on: true, model: 'claude-sonnet-5-5', maxQuestion: 1000, maxMessages: 20, ...status }));
  await page.route('**/api/assistant/chat', route => { sent.push(route.request().postData()); return route.fulfill({ status: 200, contentType: 'application/x-ndjson', body: JSON.stringify({ t: 'answer', text: 'ok', tools: [] }) + '\n' }); });
  await page.goto('/#/board');
  await page.evaluate(() => document.fonts.ready);
}

/** Hold the floating button with the mouse for `ms` and leave the finger down (call `page.mouse.up()` to release). */
async function holdDown(page, ms = 650) {
  const b = await btn(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
}

for (const scheme of ['light', 'dark']) {
  for (const [w, h, name] of [[390, 800, 'phone 390'], [1920, 1080, 'desktop 1920']]) {
    test.describe(`${name} ${scheme}`, () => {
      test.use({ viewport: { width: w, height: h } });

      test('a tap opens the chat and never listens', async ({ page }) => {
        await open(page, { scheme });
        await btn(page).click();
        await expect(dlg(page)).toBeVisible();
        expect(await calls(page)).toEqual([]);
        await expect(page.getByText(/^Listening…/)).toHaveCount(0);
      });

      test('a hold opens the chat and listens until the release; the words land after what is typed and nothing is sent', async ({ page }) => {
        const sent = [];
        await open(page, { scheme, sent });
        // typed text first, so the words must go after it
        await btn(page).click();
        await box(page).fill('Hello');
        await page.getByRole('button', { name: 'Close the assistant' }).click();
        await expect(dlg(page)).toHaveCount(0);
        await holdDown(page);
        await expect(dlg(page)).toBeVisible();
        await expect.poll(() => calls(page)).toEqual(['new', 'start']);
        await expect(page.getByText('Listening… release to stop')).toBeVisible();
        await expect(mic(page)).toHaveAttribute('aria-pressed', 'true');
        await page.evaluate(() => window.__speech.emit([['how is', false]]));
        await expect(box(page)).toHaveValue('Hello how is');
        await page.evaluate(() => window.__speech.emit([['how is', true], ['my bench', false]]));
        await expect(box(page)).toHaveValue('Hello how is my bench');
        await page.mouse.up();
        await expect.poll(() => calls(page)).toEqual(['new', 'start', 'stop']);
        await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
        await page.evaluate(() => window.__speech.emit([['how is my bench', true]])); // the final result that arrives after the release still lands
        await expect(box(page)).toHaveValue('Hello how is my bench');
        await page.waitForTimeout(600); // the release must not have clicked anything on the sheet behind the button
        await expect(dlg(page)).toBeVisible();
        expect(sent).toEqual([]); // dictation never sends
      });

      test('a hold swallows the long-press menu while the finger is down and only then', async ({ page }) => {
        await open(page, { scheme });
        await holdDown(page);
        const during = await page.evaluate(() => !document.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
        expect(during).toBe(true);
        await page.mouse.up();
        await page.waitForTimeout(600);
        const after = await page.evaluate(() => !document.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })));
        expect(after).toBe(false);
      });

      test('a finger that slides more than 10 px before the half second is a scroll: no chat, no listening', async ({ page }) => {
        await open(page, { scheme });
        const b = await btn(page).boundingBox();
        const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx - 20, cy - 4, { steps: 4 });
        await page.waitForTimeout(650);
        await page.mouse.up();
        await expect(dlg(page)).toHaveCount(0);
        expect(await calls(page)).toEqual([]);
      });

      test('the mic button starts and stops by tap, with its name, pressed state, live region and a 44px target', async ({ page }) => {
        await open(page, { scheme });
        await btn(page).click();
        await expect(dlg(page)).toBeVisible();
        const m = page.getByRole('button', { name: 'Dictate' });
        await expect(m).toHaveAttribute('aria-pressed', 'false');
        const r = await m.boundingBox();
        expect(r.width).toBeGreaterThanOrEqual(44); expect(r.height).toBeGreaterThanOrEqual(44);
        expect(r.x + r.width).toBeLessThanOrEqual(w); // on screen
        await expect(box(page)).toHaveAttribute('placeholder', 'Type, or hold the star and talk');
        await m.click();
        const on = page.getByRole('button', { name: 'Stop dictating' });
        await expect(on).toHaveAttribute('aria-pressed', 'true');
        await expect(dlg(page).getByRole('status').filter({ hasText: 'Listening' }).first()).toBeAttached();
        await expect(page.getByText('Listening… tap the mic to stop')).toBeVisible();
        await page.evaluate(() => window.__speech.emit([['squat day', true]]));
        await expect(box(page)).toHaveValue('squat day');
        await on.click();
        await expect(page.getByRole('button', { name: 'Dictate' })).toHaveAttribute('aria-pressed', 'false');
        await expect(dlg(page).getByRole('status').filter({ hasText: 'Stopped' }).first()).toBeAttached();
        expect(await calls(page)).toEqual(['new', 'start', 'stop']);
      });

      for (const reduce of [true, false]) {
        test(`the listening ring is ${reduce ? 'static under reduced motion' : 'pulsing otherwise'}`, async ({ page }) => {
          await open(page, { scheme, reduce });
          await btn(page).click();
          await page.getByRole('button', { name: 'Dictate' }).click();
          const anim = await page.getByRole('button', { name: 'Stop dictating' }).evaluate(el => ({ name: getComputedStyle(el).animationName, ring: getComputedStyle(el).outlineStyle }));
          expect(anim.ring).toBe('solid'); // a ring either way
          expect(anim.name === 'none').toBe(reduce);
        });
      }
    });
  }
}

test.describe('failures and stop rules', () => {
  test.use({ viewport: { width: 390, height: 800 } });
  const startByMic = async page => { await btn(page).click(); await page.getByRole('button', { name: 'Dictate' }).click(); await expect(page.getByRole('button', { name: 'Stop dictating' })).toBeVisible(); };

  test('permission refused: a plain line, the box left as it was, and the same line on a second try', async ({ page }) => {
    await open(page);
    await btn(page).click(); await box(page).fill('keep me');
    for (let i = 0; i < 2; i++) {
      await page.getByRole('button', { name: 'Dictate' }).click();
      await page.evaluate(() => window.__speech.fail('not-allowed'));
      await expect(page.getByRole('alert').filter({ hasText: 'The microphone is blocked' })).toBeVisible();
      await expect(box(page)).toHaveValue('keep me');
      await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    }
  });

  test('no connection, and no microphone, each say what happened', async ({ page }) => {
    await open(page);
    await btn(page).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.fail('network'));
    await expect(page.getByRole('alert').filter({ hasText: 'Dictation needs a connection' })).toBeVisible();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.fail('audio-capture'));
    await expect(page.getByRole('alert').filter({ hasText: 'Couldn’t use the microphone' })).toBeVisible();
  });

  test('nothing heard in 8 seconds ends it with a note and leaves the box alone', async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.clock.runFor(100);
    await btn(page).click();
    await box(page).fill('typed');
    await page.getByRole('button', { name: 'Dictate' }).click();
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'true');
    await page.clock.runFor(7900);
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'true'); // not yet
    await page.clock.runFor(300);
    await expect(page.getByRole('alert').filter({ hasText: 'I didn’t hear anything' })).toBeVisible();
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(box(page)).toHaveValue('typed');
  });

  test('60 seconds ends listening by itself even while words keep coming', async ({ page }) => {
    await page.clock.install();
    await open(page);
    await page.clock.runFor(100);
    await startByMic(page);
    for (let i = 0; i < 9; i++) { await page.evaluate(n => window.__speech.emit([['word' + n, false]]), i); await page.clock.runFor(7000); }
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => calls(page)).toContain('stop');
  });

  test('closing the chat stops listening and keeps the words already in the box', async ({ page }) => {
    await open(page);
    await startByMic(page);
    await page.evaluate(() => window.__speech.emit([['leg day', true]]));
    await expect(box(page)).toHaveValue('leg day');
    await page.getByRole('button', { name: 'Close the assistant' }).click();
    await expect(dlg(page)).toHaveCount(0);
    expect((await calls(page)).slice(-1)).toEqual(['abort']);
    await btn(page).click();
    await expect(box(page)).toHaveValue('leg day');
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('typing in the box stops listening, and a late result never overwrites what was typed', async ({ page }) => {
    await open(page);
    await startByMic(page);
    await page.evaluate(() => window.__speech.emit([['bench', false]]));
    await expect(box(page)).toHaveValue('bench');
    await box(page).press('End');
    await box(page).pressSequentially('!');
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    expect((await calls(page)).includes('abort')).toBe(true);
    await page.evaluate(() => window.__speech.emit([['bench press', true]]));
    await expect(box(page)).toHaveValue('bench!');
  });

  test('a page that is hidden stops listening', async ({ page }) => {
    await open(page);
    await startByMic(page);
    await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('double-clicking the mic never runs two sessions at once', async ({ page }) => {
    await open(page);
    await startByMic(page);
    await page.getByRole('button', { name: 'Stop dictating' }).click();
    await page.getByRole('button', { name: 'Dictate' }).dblclick();
    expect((await calls(page)).filter(c => c === 'start').length).toBe(2); // the tap and stop, then a double click is one start and one stop, never two live at once
    expect((await calls(page)).join(',')).toBe('new,start,stop,new,start,stop');
  });

  test('the box limit holds: the extra words are dropped and a note says so', async ({ page }) => {
    await open(page, { status: { maxQuestion: 20 } });
    await btn(page).click();
    await box(page).fill('abcdefghij');
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.emit([['one two three four five', true]]));
    const v = await box(page).inputValue();
    expect(v.length).toBeLessThanOrEqual(20);
    expect(v.startsWith('abcdefghij one')).toBe(true);
    await expect(page.getByRole('alert').filter({ hasText: 'The box is full' })).toBeVisible();
  });

  test('a chat that cannot take a question says dictation is off and does not listen', async ({ page }) => {
    await open(page, { status: { on: false, why: 'off' } });
    await btn(page).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Dictation is off while the chat can’t take a question' })).toBeVisible();
    expect(await calls(page)).toEqual([]);
  });

  test('where the browser has no speech recognition the mic, the hint and the privacy line are not drawn', async ({ page }) => {
    await open(page, { supported: false });
    await btn(page).click();
    await expect(dlg(page)).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
    await expect(box(page)).toHaveAttribute('placeholder', 'Ask about your training, food or exercises');
    await expect(page.getByText(/speech service/)).toHaveCount(0);
    await page.getByRole('button', { name: 'Close the assistant' }).click();
    await holdDown(page); // a hold still opens the chat, and does nothing else
    await expect(dlg(page)).toBeVisible();
    await page.mouse.up();
    expect(await calls(page)).toBeNull();
  });

  test('if the browser refuses the first start the mic goes away for the session', async ({ page }) => {
    await open(page, { startThrows: true });
    await btn(page).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'can’t turn speech into text' })).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
  });

  test('a slow slide (longer than 600 ms) then a lift on the button still opens nothing', async ({ page }) => {
    await open(page);
    const b = await btn(page).boundingBox();
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 15, cy, { steps: 3 });
    await page.waitForTimeout(900);
    await page.mouse.up();
    await expect(dlg(page)).toHaveCount(0);
    await btn(page).click(); // the next press is a tap again
    await expect(dlg(page)).toBeVisible();
  });

  test('a keyboard press on the button after a hold still opens the chat', async ({ page }) => {
    await open(page);
    await holdDown(page);
    await page.mouse.up();
    await page.getByRole('button', { name: 'Close the assistant' }).click();
    await expect(dlg(page)).toHaveCount(0);
    await btn(page).focus();
    await page.keyboard.press('Enter');
    await expect(dlg(page)).toBeVisible();
  });

  test('a quick tap on the mic right after a hold is let through, not eaten', async ({ page }) => {
    await open(page);
    await holdDown(page);
    await page.mouse.up();
    await mic(page).click();
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'true');
  });

  test('service-not-allowed on the very first start hides the mic for the session and keeps the blocked message; a later one does not', async ({ page }) => {
    await open(page);
    await btn(page).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.fail('service-not-allowed'));
    await expect(page.getByRole('alert').filter({ hasText: 'The microphone is blocked' })).toBeVisible();
    await expect(mic(page)).toHaveCount(0);
  });

  test('a service-not-allowed after a working start keeps the mic', async ({ page }) => {
    await open(page);
    await btn(page).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.emit([['hello', true]]));
    await page.getByRole('button', { name: 'Stop dictating' }).click();
    await page.getByRole('button', { name: 'Dictate' }).click();
    await page.evaluate(() => window.__speech.fail('service-not-allowed'));
    await expect(page.getByRole('alert').filter({ hasText: 'The microphone is blocked' })).toBeVisible();
    await expect(mic(page)).toHaveCount(1);
  });

  test('sending the question stops listening', async ({ page }) => {
    await open(page);
    await startByMic(page);
    await page.evaluate(() => window.__speech.emit([['how is my bench', true]]));
    await expect(box(page)).toHaveValue('how is my bench');
    await box(page).press('Control+Enter');
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
    expect((await calls(page)).includes('abort')).toBe(true);
  });

  test('opening History while listening ends it with an abort, and nothing it hears later reaches the question box', async ({ page }) => {
    await open(page);
    await btn(page).click();
    await mic(page).click();
    await page.evaluate(() => window.__speech.emit([['how is', false]]));
    await expect(box(page)).toHaveValue('how is');
    await page.getByRole('button', { name: 'History' }).click();
    await expect(page.getByRole('heading', { name: 'History' })).toBeVisible();
    await expect.poll(async () => (await calls(page)).includes('abort')).toBe(true);
    await page.evaluate(() => window.__speech.emit([['how is my bench', true]])); // a late result must be ignored
    await page.getByRole('button', { name: 'Back to the chat' }).click();
    await expect(box(page)).toHaveValue('how is');
    await expect(mic(page)).toHaveAttribute('aria-pressed', 'false');
  });

  test('the privacy line names the browser speech service and says the audio is never stored', async ({ page }) => {
    await open(page);
    await btn(page).click();
    await expect(page.getByText(/for example Google in Chrome and Apple in Safari/)).toBeVisible();
    await expect(page.getByText(/never receives or stores the audio/)).toBeVisible();
  });
});
