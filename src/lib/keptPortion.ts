import type { Recipe } from '../types.ts';

// The recipe form has no field for a unit or a usual amount (ReadyMadeForm edits them for ready-made food), so it passes them through. A unit says what one serving is
// ("wing"), which stops being true once Servings changes: then both go, as the usual amount was counted in that unit (brief assistant-recipe-gaps).
export function keptPortion(recipe: Pick<Recipe, 'servings' | 'unit' | 'plural' | 'usual'> | undefined, servings: number | undefined): Pick<Recipe, 'unit' | 'plural' | 'usual'> {
  if (!recipe) return {};
  const usual = recipe.usual !== undefined ? { usual: recipe.usual } : {};
  if (!recipe.unit) return usual;
  if (servings !== recipe.servings) return {};
  return { unit: recipe.unit, ...(recipe.plural ? { plural: recipe.plural } : {}), ...usual };
}
