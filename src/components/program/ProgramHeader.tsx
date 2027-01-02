import type { Program } from '../../types.ts';
import { useAppStore } from '../../store/useAppStore.js';
import { progName } from '../../lib/logic.js';
import { tipsButtonLabel } from '../../lib/tips.js';
import { navigate } from '../useRoute.js';
import { programHeadline } from '../../lib/programRowFacts.js';
import { showTabRow, showTopBand, tipsInIdentityRow, type ProgramTab } from '../../lib/programTabs.js';
import { useWide } from './useWide.js';
import './ProgramHeader.css';

// The top of the Program tab, one card: a tab row (Programs, Saved, Compare) with Tips and + New program at its right, then which program you are editing (and that it is on your Board)
// and the A | B switch (layout B, brief program-header-tabs-in-card). A phone has one view, so no tab row and no top band: Tips and + New program sit at the right of the
// 'You are editing' row (owner picked option A for Tips, 2026-12-31; + New program moved up from a floating pill, brief floating-buttons). Each button is drawn once, in whichever row the screen asks for, never a hidden copy.
export default function ProgramHeader({ k, name, prog, lib, tabs, view, onView }: { k: string; name: string; prog: Pick<Program, 'days'>; lib: boolean; tabs: readonly ProgramTab[]; view: string; onView: (v: string) => void }) {
  const cfg = useAppStore(s => s.cfg);
  const st = useAppStore.getState();
  const tipCount = useAppStore(s => (s.cfg.tipList || []).length);
  const wide = useWide();
  const tabRow = showTabRow(tabs);
  const inIdRow = tipsInIdentityRow(wide, tabRow);
  const create = <button type="button" className="btn primary createprog" aria-label="+ New program" onClick={() => { if (!st.blocked()) st.openModal({ type: 'newprog' }); }}><span>+ New<span className="createprog-long"> program</span></span></button>;
  const tips = <button type="button" className="btn tipsbtn" onClick={() => navigate('program/tips', 'push')}>{tipsButtonLabel(tipCount)}</button>;
  return (
    <section className="panel proghead" aria-label="Program header">
      {showTopBand(wide, tabRow) && <div className="ph-top">
        {tabRow && (
          <div className="ph-tabs" role="group" aria-label="Program tab view">
            {tabs.map(([v, label, text]) => (
              <button type="button" key={v} className={view === v ? 'on' : ''} aria-pressed={view === v} aria-describedby={`sectab-${v}`} onClick={() => onView(v)}><b>{label}</b><span id={`sectab-${v}`} hidden>{text}</span></button>
            ))}
          </div>
        )}
        <div className="ph-actions">
          {tips}
          {create}
        </div>
      </div>}
      <div className="ph-id">
        <div className="ph-main">
          {inIdRow ? <span className="ph-eyerow"><span className="ph-eyebrow">You are editing</span><span className="ph-actions">{tips}{create}</span></span> : <span className="ph-eyebrow">You are editing</span>}
          <span className="ph-name cond" role="heading" aria-level={2}>{name}</span>
          <span className="ph-sub">
            <span className={`pill ph-pill${lib ? '' : ' onboard'}`}>{lib ? 'Saved program' : 'On your Board'}</span>
            <span className="note">{lib ? 'Not on your Board until you put it there' : programHeadline(prog.days)}</span>
          </span>
        </div>
        <div className="seg" role="group" aria-label="Program to edit">
          {['A', 'B'].map(p => <button type="button" key={p} className={p === k ? 'on' : ''} aria-pressed={p === k} onClick={() => st.setEdProg(p)}>{progName(cfg, p)}</button>)}
        </div>
      </div>
    </section>
  );
}
