import { useAppStore } from '../../store/useAppStore.js';

// Shown when the stretch list is empty: a brand-new account (ADR 016) or one that deleted every stretch. The button opens the new-stretch sheet.
export default function StretchFirstRun() {
  const openModal = useAppStore.getState().openModal;
  return (
    <section className="notice firstrun" aria-labelledby="sfirstrun-h">
      <h3 id="sfirstrun-h">Build your stretch routine</h3>
      <p>Your stretch list is empty. Add the stretches you do, and choose for each whether it is for every day or occasional. They show up on each day of the Board as a list to look up.</p>
      <div className="actions">
        <button type="button" className="btn primary" id="sfirstrun-add" onClick={() => openModal({ type: 'stretch' })}>Add your first stretch</button>
      </div>
      <p className="note">You can add a stretch from any day's Add stretch button, and edit, reorder or delete them under Program. To try a stretch you saw online, add it under Ideas to try, Stretches, below, with a link to the video.</p>
    </section>
  );
}
