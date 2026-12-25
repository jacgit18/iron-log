import { useState } from 'react';
import { useAppStore } from '../../store/useAppStore.js';
import { exInfo } from '../../lib/data.js';
import { activeTag, atTipCap, filterTips, groupTips, noteParts, showTagFilter, tagLabel, tagsPresent, tipExercise, tipPreview, TIP_MAX } from '../../lib/tips.js';
import type { Tip } from '../../types.ts';
import ExperimentSearch from '../ExperimentSearch.jsx';
import FilterSelect from '../FilterSelect.jsx';
import Icon from '../Icon.jsx';
import RemovedNotice from '../RemovedNotice.jsx';
import './TipsLibrary.css';

function Body({ text }: { text: string }) {
  return <p className="tip-text">{noteParts(text).map((b, i) => (b.url ? <a key={i} href={b.url} target="_blank" rel="noopener noreferrer">{b.text}</a> : <span key={i}>{b.text}</span>))}</p>;
}

function Row({ tip, open, onToggle }: { tip: Tip; open: boolean; onToggle: () => void }) {
  const cfg = useAppStore(s => s.cfg);
  const st = useAppStore.getState();
  const ex = tipExercise(cfg, tip); const tag = tagLabel(tip.tag);
  return (
    <li className={`tip-row${open ? ' open' : ''}`}>
      <button type="button" className="tip-head" aria-expanded={open} onClick={onToggle}>
        <span className="tip-title">{tip.t}</span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      {(tag || ex) && <div className="tip-chips">{tag && <span className={`tip-chip t-${tip.tag}`}>{tag}</span>}{ex && <span className="tip-chip">{exInfo(cfg, ex).n}</span>}</div>}
      {open ? (
        <div className="tip-open">
          <Body text={tip.body} />
          <div className="tip-actions">
            <button type="button" className={`btn sm${tip.pin ? ' on' : ''}`} aria-pressed={!!tip.pin} aria-label={`Pin: ${tip.t}`} onClick={() => st.toggleTipPin(tip.id)}>Pin</button>
            <button type="button" className="btn sm" aria-label={`Edit: ${tip.t}`} onClick={() => st.openModal({ type: 'tip', id: tip.id })}>Edit</button>
          </div>
        </div>
      ) : <p className="tip-preview">{tipPreview(tip.body)}</p>}
    </li>
  );
}

// Tips: your own training reminders (brief tips-library), stored in cfg.tipList. Rows open to the full text; Pinned tips come first.
export default function TipsLibrary() {
  const list = useAppStore(s => s.cfg.tipList) || [];
  const [q, setQ] = useState(''); const [chosen, setTag] = useState('');
  const tag = activeTag(list, chosen);
  const [openIds, setOpenIds] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => setOpenIds(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const shown = filterTips(list, q, tag); const { pinned, rest } = groupTips(shown);
  const filtering = q.trim() !== '' || tag !== '';
  const rows = (items: Tip[]) => <ul className="tip-list">{items.map(t => <Row key={t.id} tip={t} open={openIds.has(t.id)} onToggle={() => toggle(t.id)} />)}</ul>;
  return (
    <section className="panel tips" aria-labelledby="tips-h">
      <div className="tips-head">
        <h2 id="tips-h">Tips</h2>
        <button type="button" className="btn primary" disabled={atTipCap(list)} onClick={() => useAppStore.getState().openModal({ type: 'tip', id: '' })}>New tip</button>
      </div>
      {atTipCap(list) && <p className="note">You have {TIP_MAX} tips, the most the list holds. Delete one to add more.</p>}
      <RemovedNotice scope="tip" />
      {list.length > 0 && (
        <div className="tips-filters">
          <ExperimentSearch id="tip-q" q={q} onQ={setQ} shown={shown.length} total={list.length} what={list.length === 1 ? 'tip' : 'tips'} placeholder="Title or text" />
          {showTagFilter(list.length) && (
            <FilterSelect label="Tag" value={tag} onChange={setTag}>
              <option value="">All tags</option>
              {tagsPresent(list).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
            </FilterSelect>
          )}
        </div>
      )}
      {!list.length && <p className="note">Notes to yourself about training: rules of thumb and reminders that apply everywhere, like rest times or how to breathe. Tap New tip to write the first one. A cue for one exercise (grip, bar height) belongs in that exercise's note instead.</p>}
      {list.length > 0 && !shown.length && (
        <p className="note" role="status">No tips match. <button type="button" className="btn sm ghost" onClick={() => { setQ(''); setTag(''); }}>Clear filters</button></p>
      )}
      {pinned.length > 0 && <><h3 className="tips-sec">Pinned</h3>{rows(pinned)}</>}
      {rest.length > 0 && <>{pinned.length > 0 && <h3 className="tips-sec">{filtering ? 'Other tips' : 'All tips'}</h3>}{rows(rest)}</>}
    </section>
  );
}
