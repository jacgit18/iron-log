import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import type { ProductName } from '../../shared/barcode.js';
import type { CatalogItem } from '../../types.js';
import type { NutrientUnit } from '../../shared/nutrientKeys.js';
import { useAppStore } from '../../store/useAppStore.js';
import LogSheet from './LogSheet.js';
import DetailSheet from './DetailSheet.js';
import TagSheet from './TagSheet.js';
import SlotSheet from './SlotSheet.js';
import ExerciseSheet from './ExerciseSheet.js';
import DayAddSheet from './DayAddSheet.js';
import { StretchSheet, StretchExpSheet } from './StretchSheets.js';
import IngredientLimitSheet from '../supplements/IngredientLimitSheet.js';
import SupplementAddSheet from '../supplements/SupplementAddSheet.js';
import SupplementBarcodeSheet from '../supplements/SupplementBarcodeSheet.js';
import SupplementSheet, { type SupplementDraft } from './SupplementSheet.js';
import ExperimentSheet from './ExperimentSheet.js';
import TipSheet from './TipSheet.js';
import TodoGoalSheet from './TodoGoalSheet.js';
import MoveSheet from './MoveSheet.js';
import NewProgramSheet from './NewProgramSheet.js';
import ImportSheet from './ImportSheet.js';
import HelpSheet from './HelpSheet.js';
import IdeaAddSheet from './IdeaAddSheet.js';
import StretchIdeaAddSheet from './StretchIdeaAddSheet.js';
import ShareSheet from './ShareSheet.js';
import RestDateSheet from './RestDateSheet.js';
import BarcodeSheet from '../diet/BarcodeSheet.js';
import PortionSheet from '../diet/PortionSheet.js';
import AddFoodSheet from '../nutritionBoard/AddFoodSheet.js';
import DailySnacksSheet from '../nutritionBoard/DailySnacksSheet.js';
import DrinkSheet from '../nutritionBoard/DrinkSheet.js';
import EatenRowSheet from '../nutritionBoard/EatenRowSheet.js';
import PlanMoveSheet from '../nutritionBoard/PlanMoveSheet.js';
import ManageSheet from '../nutritionBoard/ManageSheet.js';
import RepeatSheet from '../nutritionBoard/RepeatSheet.js';
import WeekSheet from '../nutritionBoard/WeekSheet.js';
import SupplementPickSheet from '../nutritionBoard/SupplementPickSheet.js';
import SupplementTotalsSheet from '../nutritionBoard/SupplementTotalsSheet.js';
import BoardFilterSheet from '../board/BoardFilterSheet.js';
import BulkShareSheet from '../grocery/BulkShareSheet.js';
import PriceHistorySheet from '../grocery/PriceHistorySheet.js';
import ReceiptSheet from '../grocery/ReceiptSheet.js';
import ReceiptLater from '../grocery/ReceiptLater.js';
import ReceiptViewer from '../grocery/ReceiptViewer.js';
import FillNutritionSheet from '../recipes/FillNutritionSheet.js';
import RecipeFilters from '../recipes/RecipeFilters.js';
import RowMenuSheet from '../program/RowMenuSheet.js';
import QaPickerSheet from './QaPickerSheet.js';
import DraftForm from '../assistant/DraftForm.js';

const TidyNamesSheet = lazy(() => import('../grocery/TidyNamesSheet.js')); // its own chunk: opened only from the Tidy names row (brief receipt-tidy-names)
const PlateSheet = lazy(() => import('../nutritionBoard/PlateSheet.js')); // its own chunk (brief meal-composer): opened only from Add food > Combine foods or a combined row's Edit
const AssistantSheet = lazy(() => import('../assistant/AssistantSheet.js')); // its own chunk (ADR 180): the chat loads when the button is first pressed

// Shown while the assistant's chunk loads: dims the screen, closes on a tap, and keeps the page behind out of reach like a Sheet does.
function LoadingScrim() {
  const shownAt = useRef(Date.now());
  useLayoutEffect(() => {
    const bg = [...document.querySelectorAll('.wrap, .timer-region, .skip')];
    bg.forEach(el => { (el as HTMLElement).inert = true; });
    return () => { bg.forEach(el => { (el as HTMLElement).inert = false; }); };
  }, []);
  // A tap in the first moments is the second half of a double tap on the button that opened this, not a request to close.
  return <div className="scrim" aria-hidden="true" onClick={() => { if (Date.now() - shownAt.current > 400) useAppStore.getState().closeModal(); }} />;
}

// The open sheet, if any (state.modal). Its own chunk: App loads it after the first screen.
export default function Modal() {
  const modal = useAppStore(s => s.modal);
  const slotExists = useAppStore(s => (s.modal && s.modal.type === 'log' ? s.logTargetExists(s.modal.slotId, s.modal.idx) : true));
  if (!modal || !slotExists) return null;
  switch (modal.type) {
    case 'log': return <LogSheet key={`${modal.slotId}:${modal.idx}`} slotId={modal.slotId} idx={modal.idx} />;
    case 'detail': return <DetailSheet exId={modal.exId} />;
    case 'tags': return <TagSheet key={modal.exId} exId={modal.exId} />;
    case 'slot': return <SlotSheet key={`slot-${modal.idx}`} idx={modal.idx} col={modal.col} target={modal.target} fromExp={modal.fromExp} />;
    case 'tip': return <TipSheet key={String(modal.id ?? 'new')} id={String(modal.id ?? '')} />;
    case 'todogoal': return <TodoGoalSheet key={String(modal.id ?? '')} id={String(modal.id ?? '')} />;
    case 'experiment': return <ExperimentSheet key={modal.id || 'new'} id={modal.id} />;
    case 'stretch': return <StretchSheet key={modal.id || (modal.fromExp ? `exp-${modal.fromExp}` : `new-${modal.group ?? ''}-${modal.phase ?? ''}`)} id={modal.id} fromExp={modal.fromExp} group={modal.group} phase={modal.phase === 'static' ? 'static' : modal.phase === 'dynamic' ? 'dynamic' : undefined} />;
    case 'stretchexp': return <StretchExpSheet key={modal.id || 'new'} id={modal.id} />;
    case 'suppadd': return <SupplementAddSheet backToManage={modal.from === 'manage'} found={modal.found as ProductName | undefined} listing={modal.listing as CatalogItem | undefined} startQ={modal.q as string | undefined} />;
    case 'suppscan': return <SupplementBarcodeSheet />;
    case 'supplement': return <SupplementSheet key={modal.id || 'new'} id={modal.id} backToManage={modal.from === 'manage'} draft={modal.draft as SupplementDraft | undefined} />;
    case 'exercise': return <ExerciseSheet key={modal.exId} exId={modal.exId} />;
    case 'dayadd': return <DayAddSheet key={modal.col} col={modal.col} />;
    case 'moveprog': return <MoveSheet key={`move-${modal.idx}`} idx={modal.idx as number} />;
    case 'newprog': return <NewProgramSheet />;
    case 'import': return <ImportSheet />;
    case 'rowmenu': return <RowMenuSheet key={`rowmenu-${modal.idx}`} idx={modal.idx as number} />;
    case 'restdate': return <RestDateSheet key={modal.day as number} day={modal.day as number} />;
    case 'qapicker': return <QaPickerSheet />;
    case 'draftform': return <DraftForm />;
    case 'assistant': return <Suspense fallback={<LoadingScrim />}><AssistantSheet /></Suspense>;
    case 'barcode': return <BarcodeSheet />;
    case 'boardfilter': return <BoardFilterSheet />;
    case 'bulkshare': return <BulkShareSheet />;
    case 'nbadd': return <AddFoodSheet key={String(modal.day ?? '')} />;
    case 'nbdrink': return <DrinkSheet key={String(modal.day ?? '')} />;
    case 'nbplate': return <Suspense fallback={<LoadingScrim />}><PlateSheet key={`${String(modal.day ?? '')}:${String(modal.id ?? '')}:${String(modal.replaceId ?? '')}`} /></Suspense>;
    case 'nbplanmove': return <PlanMoveSheet />;
    case 'nbeaten': return <EatenRowSheet key={String(modal.id ?? '')} id={String(modal.id ?? '')} />;
    case 'nbmanage': return <ManageSheet />;
    case 'nbrepeat': return <RepeatSheet key={`${String(modal.day ?? '')}:${String((modal.item as { id?: string } | undefined)?.id ?? '')}`} />;
    case 'nbweeks': return <WeekSheet />;
    case 'nbsnacks': return <DailySnacksSheet />;
    case 'nbsuppick': return <SupplementPickSheet key={String(modal.day ?? '')} day={String(modal.day ?? '')} />;
    case 'ingredientlimit': return <IngredientLimitSheet key={String(modal.name ?? '')} name={String(modal.name ?? '')} label={modal.label ? String(modal.label) : undefined} day={String(modal.day ?? '')} unit={(modal.unit as NutrientUnit | undefined) ?? 'mg'} />;
    case 'nbsupptotals': return <SupplementTotalsSheet day={String(modal.day ?? '')} />;
    case 'portion': return <PortionSheet key={String(modal.id ?? '')} />;
    case 'pricehistory': return <PriceHistorySheet key={String(modal.id ?? '')} />;
    case 'receipt': return <ReceiptSheet />;
    case 'tidynames': return <Suspense fallback={<LoadingScrim />}><TidyNamesSheet /></Suspense>;
    case 'receiptlater': return <ReceiptLater key={String((modal.receipt as { id?: string } | undefined)?.id ?? '')} />;
    case 'receiptview': return <ReceiptViewer key={String((modal.receipt as { id?: string } | undefined)?.id ?? '')} />;
    case 'recipefilters': return <RecipeFilters />;
    case 'fillnutrition': return <FillNutritionSheet key={String(modal.id ?? '')} id={String(modal.id ?? '')} />;
    case 'ideaadd': return <IdeaAddSheet key={String(modal.id ?? '')} id={String(modal.id ?? '')} />;
    case 'stretchideaadd': return <StretchIdeaAddSheet key={String(modal.id ?? '')} id={String(modal.id ?? '')} />;
    case 'help': return <HelpSheet />;
    case 'share': return <ShareSheet title={String(modal.title ?? '')} url={String(modal.url ?? '')} />;
    default: return null;
  }
}
