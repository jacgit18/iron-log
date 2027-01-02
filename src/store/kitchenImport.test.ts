// Done when 5 of brief assistant-my-kitchen: export, then erase settings, then a Replace import with Settings ticked brings the kitchen back; erase alone removes it.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import '../test/browserStubs.js';
import type { Kitchen } from '../shared/kitchen.js';

// No IndexedDB in the test environment: the daily copy's save is recorded instead.
vi.mock('../lib/autoBackup.js', async importOriginal => ({ ...(await importOriginal<object>()), saveDailyBackup: vi.fn(async () => 'saved') }));

let useAppStore: any, buildDataFile: any; // oxlint-disable-line no-explicit-any
const st = () => useAppStore.getState();
const kitchen: Kitchen = { appliances: [{ n: 'Ninja French Door', m: ['Air Fry', 'Bake'] }], note: 'One sheet pan.' };
const load = async (text: string) => { await st().readImportFile({ name: 'd.json', arrayBuffer: async () => new TextEncoder().encode(text).buffer }); };

beforeAll(async () => {
  ({ useAppStore } = await import('./useAppStore.js'));
  ({ buildDataFile } = await import('../lib/export.js'));
  await st().init();
});

describe('My kitchen in export, erase and import', () => {
  it('is removed by erasing the settings, and brought back by a Replace import with Settings ticked', async () => {
    st().mutateCfg((c: any) => { c.diet = { kcal: 2900, kitchen }; }); // oxlint-disable-line no-explicit-any
    const text = JSON.stringify(buildDataFile(st().snapshot(), {}));
    await st().eraseData({ settings: true });
    expect(st().cfg.diet).toBeUndefined();
    await load(text);
    await st().applyImport('replace');
    expect(st().cfg.diet.kitchen).toEqual(kitchen);
  });
  it('is kept when Settings is not ticked, and removed when it is ticked and the file has none', async () => {
    const bare = JSON.stringify(buildDataFile({ ...st().snapshot(), cfg: { ...st().cfg, diet: undefined } }, {}));
    await load(bare);
    st().setImportSection('settings', false);
    await st().applyImport('replace');
    expect(st().cfg.diet.kitchen).toEqual(kitchen);
    await load(bare);
    await st().applyImport('replace');
    expect(st().cfg.diet?.kitchen).toBeUndefined();
  });
});
