import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// The words the policy promises must match what the system does. These are the numbers that live in two places.
const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('the policy and the system agree', () => {
  const policy = read('public/privacy.html');
  const text = policy.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  it('backups are kept as many days as the policy says', () => {
    // A file is deleted after RETENTION_DAYS and stays recoverable for SOFT_DELETE_DAYS more (an operator's undo), so the two together are
    // what the policy promises. Both are set explicitly in the script, so a Google default cannot change the promise.
    const script = read('scripts/backup-cloud-run.sh');
    const kept = Number(/RETENTION_DAYS="\$\{RETENTION_DAYS:-(\d+)\}"/.exec(script)?.[1]);
    const undo = Number(/SOFT_DELETE_DAYS="\$\{SOFT_DELETE_DAYS:-(\d+)\}"/.exec(script)?.[1]);
    expect(kept + undo).toBe(30);
    expect(script).toMatch(/buckets create[^\n]*\\\n\s*--soft-delete-duration/); // a new bucket is made with it
    expect(script).toMatch(/buckets update[^\n]*--soft-delete-duration/); // and an existing one is brought into line
    expect(text).toContain('within 30 days');
    expect(text).toMatch(/Nightly backups[^.]*30 days/);
  });

  it('the sign-in lifetime matches the session wording', () => {
    expect(/export const SESSION_DAYS = (\d+)/.exec(read('server/auth/betterAuth.ts'))?.[1]).toBe('30');
    expect(text).toContain('Up to 30 days from last use');
  });

  it('paid plans: the sentences about Stripe are tied to the code that does them, so the text cannot go live ahead of the code', () => {
    // Deleting the account ends the subscription first by deleting the Stripe customer, and the customer id is stored in `users`.
    expect(text).toContain('deleting your account also deletes your customer record at Stripe');
    expect(read('server/commands/account.ts')).toContain('cancelBilling');
    expect(read('server/billing.ts')).toMatch(/customers\.del\(/);
    expect(read('db/migrations/20261022000001_billing_plan_state.sql')).toContain('stripe_customer_id');
    // The Terms send people to Manage billing in Settings: the button must say exactly that.
    const terms = read('public/terms.html');
    expect(terms).toContain('(Manage billing)');
    expect(read('src/components/settings/BillingPanel.tsx')).toContain("'Manage billing'}</button>");
    // The refund window the Terms state.
    expect(terms).toContain('refund within 14 days');
    // The summary and the transfers section name Stripe, as the processor table does.
    expect(text).toMatch(/Stripe, takes the payment/);
    expect(text).toMatch(/including Stripe for payments/);
  });

  it('names the operator and one contact, the same on both pages, and the minimum age', () => {
    const terms = read('public/terms.html');
    for (const page of [policy, terms]) {
      expect(page).toContain('Joshua Carpentier');
      expect(page).toContain('mailto:hello@loadbearer.app');
    }
    expect(text).toContain('18 and over');
    expect(terms).toContain('18 years old');
  });

  it('the emailed sign-in code wording matches the code rules and names Resend', () => {
    const auth = read('server/auth/betterAuth.ts');
    expect(/export const CODE_MINUTES = (\d+)/.exec(read('server/auth/otpEmail.ts'))?.[1]).toBe('5');
    expect(auth).toMatch(/otpLength: 6[\s\S]*expiresIn: CODE_MINUTES \* 60[\s\S]*allowedAttempts: 3[\s\S]*storeOTP: \{ hash:/);
    expect(text).toContain('six-digit code');
    expect(text).toContain('expires after 5 minutes and allows 3 wrong tries');
    expect(text).toContain('stored only as a hash');
    expect(text).toMatch(/Resend \(email delivery/);
    expect(text).toMatch(/Sign-in codes \(emailed\)/);
    // "removed when you delete your account": the delete route clears every code kept under the address.
    expect(read('server/app.ts')).toMatch(/deleteVerificationByIdentifier\(`\$\{kind\}-otp-\$\{email\.toLowerCase\(\)\}`\)/);
  });

  it('names USDA and Open Food Facts and says barcode photos are read on the device', () => {
    expect(read('server/foodSearch.ts')).toContain('https://api.nal.usda.gov/fdc/v1/foods/search');
    expect(read('server/openFoodFacts.ts')).toContain('https://world.openfoodfacts.org/api/v2/product');
    expect(text).toMatch(/USDA FoodData Central \(public food database\)/);
    expect(text).toMatch(/Open Food Facts \(public food database/);
    expect(text).toContain('A barcode photo is read on your device');
    expect(text).toMatch(/Food search words and barcode numbers/);
  });

  it('says what the app really keeps about sessions and what it never does', () => {
    expect(text).toMatch(/IP address and (the )?browser or device description/);
    expect(text).toContain('no advertising and no tracking');
    expect(text).toContain('no analytics unless you switch on anonymous usage counts');
    // The usage counts (brief opt-in-usage-counts): off by default, six named events, nothing about the person, 90 days.
    expect(text).toContain('Anonymous usage counts (only if you turn them on in Settings, off by default)');
    expect(text).toContain('not linked to your account');
    expect(text).toMatch(/Anonymous usage counts \(only if you turned them on\)\s*Up to 90 days/);
    expect(text).toContain('do not sell');
  });

  it('push alerts: the policy names what is kept and for how long, as the system does', () => {
    // The 3 hours a queued alert can wait is the most the server accepts (MAX_AHEAD_MS), and the policy says so.
    expect(/export const MAX_AHEAD_MS = (\d+) \* 60 \* 60_000/.exec(read('server/push/validate.ts'))?.[1]).toBe('3');
    expect(text).toContain('at most 3 hours ahead');
    expect(text).toMatch(/Push alerts \(only if you turn them on/);
    expect(text).toContain('Cloud Tasks');
    expect(text).toMatch(/notification service of your browser or phone maker/);
    expect(text).toMatch(/Push alerts: your device’s address and keys/);
    // An alert carries the device entry, a time and a short text, never workout data: the fire route's payload has exactly these fields, plus, for the
    // drink-water reminder only, how often it repeats and when its hours end (`repeat`), which the policy names.
    expect(read('server/push/cloudTasks.ts')).toMatch(/payload = \{ subscriptionId: job\.subscriptionId, kind: job\.kind, key: job\.key, at: job\.at, body: job\.body, \.\.\.\(job\.repeat \? \{ repeat: job\.repeat \} : \{\}\) \}/);
    expect(text).toMatch(/drink-water reminder[\s\S]*?asks for the next one after each is sent/);
    expect(text).toMatch(/how often it repeats and when your reminder hours end/);
  });

  it('push alerts: the deletion triggers the policy lists are the ones in the database', () => {
    // "turn off" is the unsubscribe route; "erase" is erase_my_data(); "delete your account" is the foreign key's cascade.
    expect(read('server/push/routes.ts')).toMatch(/router\.post\('\/unsubscribe'[\s\S]*deleteFrom\('push_subscription'\)/);
    expect(read('db/migrations/20261014000003_push_subscription.sql')).toMatch(/delete from push_subscription where user_id = uid/);
    expect(read('db/migrations/20261014000003_push_subscription.sql')).toMatch(/user_id\s+bigint not null references users \(id\) on delete cascade/);
    // "sign out": Sign out (the account menu) takes this phone off the server first, while still signed in (PR 6); both places that sign out use the one flow.
    expect(read('src/lib/signOutFlow.ts')).toMatch(/await s\.disablePush\(\)[^\n]*\n\s*const done = await s\.signOut\(\)/);
    expect(read('src/components/AccountBadge.tsx')).toMatch(/signOutFlow\(\{ disablePush,/);
    expect(read('src/components/OtherAccountCard.tsx')).toMatch(/signOutFlow\(\{ disablePush,/);
    expect(text).toMatch(/Push alerts: your device’s address and keys[^.]*turn the alerts off[^.]*erase your data or delete your account/);
  });

  it('the policy and Settings link the public deletion page', () => {
    expect(policy).toContain('href="/delete-account"');
    expect(read('src/components/settings/DeleteMyData.tsx')).toContain('href="/delete-account"');
  });

  it('the deletion page says what the app and the policy say', () => {
    const page = read('public/delete-account.html');
    const words = page.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
    // The same operator and contact as the policy and the terms, and the page names the app.
    expect(page).toContain('mailto:hello@loadbearer.app');
    expect(page).toContain('Joshua Carpentier');
    expect(words).toContain('Loadbearer');
    // The in-app path: the group title and the buttons are the ones Settings draws, and the typed word is the one the API wants.
    const settings = read('src/components/settings/Settings.tsx');
    const panel = read('src/components/settings/DeleteMyData.tsx');
    expect(settings).toContain('title="Erase & delete"');
    expect(panel).toContain('Delete my account permanently');
    expect(panel).toContain('Erase everything in my account');
    expect(panel).toContain('Export all data first');
    expect(words).toContain('Erase & delete');
    expect(words).toContain('Delete my account permanently');
    expect(words).toContain('Erase everything in my account');
    expect(words).toContain('Export all data first');
    expect(read('server/commands/account.ts')).toContain("DELETE_WORD = 'DELETE'");
    expect(read('server/commands/account.ts')).toContain("ERASE_WORD = 'ERASE'");
    expect(words).toMatch(/type DELETE and tap/);
    expect(words).toMatch(/type ERASE/);
    // Retention is the policy's: backups 30 days, logs about 30 days, messages to us 24 months, and the answer time is one month.
    expect(words).toMatch(/Nightly backups of the service Up to 30 days/);
    expect(words).toContain('within 30 days');
    expect(words).toMatch(/Platform logs and error reports About 30 days/);
    expect(words).toContain('no longer than 24 months');
    expect(words).toContain('We answer within one month');
    expect(text).toContain('24 months');
    expect(text).toContain('within one month');
  });

  it('describes the usage counts as the code does: six named events, 90 days', () => {
    expect(read('db/migrations/20261028000001_usage_days.sql')).toContain('day < today - 90');
    expect(read('src/shared/usage.ts')).toMatch(/USAGE_EVENTS = \[('[a-z_]+',? ?){6}\]/);
  });

  it('serves the deletion page at /delete-account, past the service worker and the preview server', () => {
    expect(read('server/app.ts')).toMatch(/app\.get\('\/delete-account'[\s\S]*sendFile\('delete-account\.html'/);
    // An installed app's worker would otherwise answer a visit to the extensionless address with the app.
    // Workbox tests the denylist against pathname + search, so the query string and a trailing slash must be let through too.
    const line = read('src/sw.ts').split('\n').find(l => l.includes('denylist:')) ?? '';
    const list = [...line.matchAll(/(?<=[\[,]\s)\/(.+?)\/(?=[,\]])/g)].map(m => new RegExp(m[1]!));
    const denied = (path: string) => list.some(re => re.test(path));
    for (const path of ['/delete-account', '/delete-account?from=play', '/delete-account/', '/delete-account/?a=1']) expect(denied(path), path).toBe(true);
    for (const path of ['/', '/delete-accounts', '/delete-account.html', '/board']) expect(denied(path), path).toBe(false);
    expect(read('vite.config.js')).toContain('deleteAccountPage()');
  });

  it('says what the assistant sends to Anthropic, that it only reads, and that it is open to every signed-in account', () => {
    // brief ai-assistant, ADR 162: a chat sends questions and workout data (never name, email or account id) to the vendor claudeApi.ts calls.
    expect(read('server/assistant.ts')).toContain('askModelWithTools');
    expect(text).toContain('The assistant (optional)');
    expect(text).toContain('It is open to every signed-in account');
    expect(text).not.toContain('not open to most accounts');
    // Health data goes to Anthropic only after a tick that names it: the policy says so, and the box's label names the data and the provider.
    expect(text).toContain('given by ticking the box in the assistant before your first question');
    expect(read('src/lib/assistantConsent.ts')).toMatch(/CONSENT_LABEL = '[^']*health information[^']*training, food, body weight[^']*Anthropic/);
    // Fill nutrition calls the same provider for every signed-in account (server/ingredients.ts), so the policy names it.
    expect(read('server/ingredients.ts')).toContain('askModelJson');
    expect(text).toContain('Fill nutrition (only if you press it)');
    expect(text).toContain('Anthropic (AI service that matches ingredient lines to foods');
    expect(text).toContain('We do not send your name, email or account id');
    expect(text).toContain('The assistant can read your data and draft a program for you to look at');
    // brief ai-assistant-phase-2, ADR 163: a draft request sends library exercise names, the form answers and the things-to-avoid note; no version bump until release.
    expect(text).toContain('A draft request also sends the names of the exercises in your exercise library');
    expect(text).toContain('an optional note of things to avoid');
    // brief ai-assistant-any-exercise, ADR 176: a draft may search the public exercise list and propose new exercises; Save adds them to the library. No version bump until release.
    expect(text).toContain('search a public list of exercises kept in our own database');
    expect(text).toContain('the words it searches for and the exercises it finds');
    expect(text).toContain('it may propose a few new exercises of its own, which you see on the draft before you save');
    expect(text).toContain('any exercises in that draft that are not in your exercise library yet');
    expect(text).toContain('changes nothing until you tap Save on a draft');
    // ADR 210 (privacy 1.27): History is saved to the account and synced; a delete removes the words, it is not in the export, and the app's own limit matches the policy's 30.
    expect(text).toContain('saves your recent assistant conversations to your account, on our servers');
    expect(text).toContain('removes its words from our servers straight away');
    expect(text).toContain('History is not in your export file or your account’s backup copies');
    expect(text).not.toContain('We do not store the conversation on our servers');
    expect(text).toContain('up to 30 conversations');
    expect(read('src/lib/assistantHistory.ts')).toMatch(/HISTORY_MAX_ITEMS\s*=\s*30/);
    // ADR 181 (privacy 1.15): dictation is the browser's own speech service; the app never receives the audio.
    expect(text).toContain('Voice dictation in the assistant (optional)');
    expect(text).toContain('does not receive, record or store the audio');
    expect(text).toContain('never its words');
    expect(text).toContain('not medical advice');
    // brief ai-assistant-general-fitness, ADR 185 (privacy 1.16): the assistant also answers general fitness and food questions from what the AI already knows; no web search.
    expect(text).toContain('and general questions about training, exercises, food, sleep and healthy habits');
    expect(text).toContain('A general question that is not about your own data sends only that question');
    expect(text).toContain('it does not search the internet or look up articles');
    expect(text).toContain('What you type into a question is sent as you typed it');
    expect(text).toContain('the app does not send your other saved notes or the names of what you ate. It sends your meal plan only when you ask the assistant about it');
    // brief meal-assistant-draft, ADR 196 (privacy 1.17): a meal draft sends the matching saved foods' names, units and usual amounts, never their numbers; nothing is logged unless the person taps Log.
    expect(text).toContain('only the saved foods that match the words in your question');
    expect(text).toContain('never its calories or any other nutrition numbers');
    expect(text).toContain('it is not logged or saved unless you tap Log there');
    expect(text).toContain('it reads your workout data when a question needs it (or answers from general knowledge)');
    // brief assistant-nutrition-read, ADR 198 (privacy 1.18): day totals and targets are sent, never the names of what was eaten or vitamins or minerals, and no body weight as such, but a target the app worked out from the goal and latest weight can reveal them (said in the text); the assistant cannot log or plan.
    expect(text).toContain('our server works out your totals itself');
    expect(text).toContain('It never sends the names of what you ate, or your vitamins and minerals, and it does not send your body weight as such');
    expect(text).toContain('the daily targets it sends are the ones the app works out from your goal weight and latest weight, so they can reveal those numbers');
    expect(text).toContain('The assistant cannot log anything or add anything to Shopping, and it cannot change your plan or save a price by itself');
    // brief assistant-week-draft, ADR 203 (privacy 1.20): a week draft sends the matching saved foods' names, units and usual amounts and the plan as above; nothing is added to the plan unless the person taps Add to plan.
    expect(text).toContain('nothing is added to your plan unless you tap Add to plan on it, which you can undo');
    // brief recipe-draft, ADR 205 (privacy 1.21): a recipe draft is written from the person's words with no numbers; its ingredient lines go through the server to Anthropic to be matched to USDA foods; nothing is saved unless Save to Recipes is tapped.
    expect(text).toContain('it writes one from your words, with no calories or other nutrition numbers');
    // brief assistant-recipe-gaps, ADR 211 (privacy 1.28): up to two cards; named saved foods are sent by name, unit and usual amount; the suggested amount stays on the device.
    expect(text).toContain('our server looks up your saved foods that match those words and sends their names, units and usual amounts to Anthropic, never their calories');
    expect(text).toContain('worked out on your device and is not sent');
    expect(text).toContain('the app sends each card’s ingredient lines');
    expect(text).toContain('nothing is saved to your recipes unless you tap Save to Recipes');
    // brief assistant-plan-read, ADR 202 (privacy 1.19): planned recipe and saved meal names and the names of missing ingredients are sent when a plan question is asked; no ingredient amount, price or store.
    expect(text).toContain('our server reads your meal plan for up to 14 days from today');
    expect(text).toContain('on your plan, on your available list and among your daily snacks and repeats for the days asked about');
    expect(text).toContain('an item you already ate is sent without its name');
    expect(text).toContain('and the names (only the names) of the ingredients that are missing from your Shopping list');
    expect(text).toContain('sends no ingredient amount, price, store or quantity');
    expect(read('server/assistantTools.ts')).toContain("'grocery_item'");
    // brief assistant-grocery-prices (privacy 1.26): a grocery price question sends item names, stores, dates, counts and prices, never sharing people, payers or notes.
    expect(text).toContain('each bought item’s name, store, date and time, count and price');
    expect(text).toContain('it never sends who you share with, who paid, or your notes');
    expect(read('server/assistantTools.ts')).toContain("'diet_entry'");
    // brief assistant-my-kitchen (privacy 1.29): the saved kitchen goes with every question, general ones included, and is erased with the settings.
    expect(text).toContain('all of it is sent with every question, general ones included');
    expect(text).toContain('the earlier questions and answers of the same conversation, and your saved kitchen if you have one');
    expect(text).toContain('erasing your settings removes it');
    // brief assistant-price-estimates, ADR 217 (privacy 1.30): a price draft is saved only by a tap, marked as an estimate, and its card is not kept in History.
    expect(text).toContain('nothing is saved unless you tap Save prices, which saves them on that month’s lines marked as estimates');
    expect(text).toContain('That card is not kept in your History');
    expect(text).toContain('it cannot change your plan or save a price by itself');
    // the line about automated decisions no longer says AI only ever reads a photo.
    expect(text).toContain('Where the assistant (above) answers a question');
  });

  it('names the AI provider the scan routes call, and says the photo is read by AI', () => {
    // claudeApi.ts is the only place that knows the vendor (the scans and the ingredient resolver call it); if its address changes, the policy has to name the new one.
    expect(read('server/claudeApi.ts')).toContain('https://api.anthropic.com/');
    const scan = read('server/scan.ts');
    expect(text).toMatch(/Anthropic \(AI service that reads the photo/);
    expect(text).toContain('artificial intelligence (AI)');
    expect(text).toContain('Scan label');
    expect(text).toContain('Scan the bottle’s label');
    expect(text).toContain('Scan receipt');
    // the per-account scan count (brief: scans open to everyone, PR 804): the policy says it is open to every signed-in account and what is counted (saved since ADR 209).
    expect(text).toContain('open to every signed-in account');
    expect(text).toContain('That count is saved with your account');
    // "we do not keep a label photo": the scan route's own header promises the photo is never written, logged or cached.
    expect(scan).toMatch(/never written to disk or the database, never logged, never cached/);
    expect(text).toContain('we do not keep a label photo');
  });

  it('saved receipt photos: the policy names what is kept, and the erase and account-delete paths remove it', () => {
    const migration = read('db/migrations/20261104000001_receipts.sql');
    // The newest migration that defines erase_my_data() is the live one: it must still delete receipts.
    const newestErase = readdirSync(new URL('../db/migrations', import.meta.url)).filter((f) => f.endsWith('.sql')).sort().reverse().map((f) => read(`db/migrations/${f}`)).find((m) => /create or replace function erase_my_data\(\)/.test(m)) ?? '';
    expect(migration).toMatch(/create table receipts[\s\S]*data\s+bytea not null/);
    expect(migration).toContain('references users (id) on delete cascade'); // deleting the account
    expect(newestErase).toMatch(/create or replace function erase_my_data\(\)[\s\S]*delete from receipts/); // erasing everything
    expect(text).toMatch(/Saved receipts \(photo, store, date, total, month, note\)/);
    expect(text).toMatch(/erase your data or delete your account \(removed immediately from the live service; backups within 30 days\)/);
  });

  it("says what is stored for the assistant's spending limit, and that erasing does not reset it", () => {
    // brief assistant-spend-cap, ADR 207 (privacy 1.23): an amount and a start time per account, and one total with no account.
    for (const words of ['how much your questions have cost in the current 24 hours', 'no questions or answers', 'Erasing your data does not reset it; deleting your account removes it', 'The assistant’s daily spending total for your account']) expect(policy).toContain(words);
  });

  it("says that the scan and fill counts are saved, and that erasing does not reset them", () => {
    // brief saved-day-caps, ADR 209 (privacy 1.25).
    for (const words of ['That count is saved with your account', 'how many fills your account has used in the last 24 hours', 'How many scans and fills your account has used today']) expect(policy).toContain(words);
    expect(policy).not.toContain('is never written to the database');
  });

  it('the pages link to each other and carry a date and version', () => {
    expect(policy).toContain('href="terms.html"');
    expect(read('public/terms.html')).toContain('href="privacy.html"');
    for (const page of [policy, read('public/terms.html'), read('public/delete-account.html')]) expect(page).toMatch(/Last updated: \d+ \w+ \d{4} · Version \d+\.\d+/);
  });
});
