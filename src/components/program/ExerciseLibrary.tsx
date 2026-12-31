import { useAppStore } from '../../store/useAppStore.js';
import { navigate } from '../useRoute.js';
import ExerciseList from '../settings/ExercisesScreen.jsx';
import TipsLibrary from './TipsLibrary.jsx';

// Exercises has two sides, Library and Tips (ADR 192). The address picks the side (#/program/exercises, #/program/tips); the switch swaps it with replace, nothing is stored.
export default function ExerciseLibrary({ side = 'library' }: { side?: 'library' | 'tips' }) {
  const tipCount = useAppStore(s => (s.cfg.tipList || []).length);
  const go = (v: 'library' | 'tips') => navigate(v === 'tips' ? 'program/tips' : 'program/exercises', 'replace');
  return (
    <>
      <div className="seg exside" role="group" aria-label="Exercises side">
        <button type="button" className={side === 'library' ? 'on' : ''} aria-pressed={side === 'library'} onClick={() => go('library')}>Library</button>
        <button type="button" className={side === 'tips' ? 'on' : ''} aria-pressed={side === 'tips'} onClick={() => go('tips')}>{`Tips · ${tipCount}`}</button>
      </div>
      <div hidden={side === 'tips'}><ExerciseList /></div>{/* kept mounted so the Library's search and filters survive a visit to Tips */}
      {side === 'tips' && <TipsLibrary />}
    </>
  );
}
