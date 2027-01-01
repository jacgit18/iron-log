import { useEffect } from 'react';
import Board from './Board.jsx';
import { boardFix } from '../../lib/route.js';
import { navigate, tidyRenamed, useRoutePath } from '../useRoute.js';

// The Board tab is one screen: each day's Pre-workout stretches, the workout and the Post-workout stretches (brief merged-board part 2, ADR 170). There is no Workout | Stretches
// switch. `#/board/stretches` and `#/program/stretches` are renamed addresses, so tidyRenamed swaps them for `board/workout`, and plain `#/board` is rewritten to it too.
export default function BoardTab() {
  const path = useRoutePath();
  useEffect(() => { tidyRenamed(); const fix = boardFix(path); if (fix) navigate(fix, 'replace'); }, [path]);
  useEffect(() => { window.addEventListener('hashchange', tidyRenamed); return () => window.removeEventListener('hashchange', tidyRenamed); }, []); // an old address typed while the Board is open (the screen does not change, so the effect above does not run)
  return <Board />;
}
