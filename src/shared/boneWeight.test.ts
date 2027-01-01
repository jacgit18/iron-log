import { describe, expect, it } from 'vitest';
import { edibleShare } from './boneWeight.js';

describe('edibleShare: how much of a stated weight is food for a bone-in cut (USDA refuse)', () => {
  it.each([
    ['2 lb chicken wings', 0.62], ['2 lb bone-in chicken wings', 0.62], ['1 kg wings, patted dry', 0.62], ['2 lb chicken wing drumettes', 0.62],
    ['2 lb chicken wings with honey sriracha sauce', 0.62], ['2 lb chicken wings with dry rub', 0.62], ['2 lb chicken wings, with minced garlic', 0.62], ['2 lb chicken wings and freshly ground black pepper', 0.62], ['2 lb chicken wings for the grill', 0.62],
    ['6 chicken drumsticks (1.5 lb)', 0.66], ['2 lb bone-in chicken thighs', 0.84], ['3 lb chicken leg quarters', 0.73], ['2 lb chicken legs', 0.73],
    ['4 lb whole chicken', 0.68], ['1 (4 lb) whole roasting chicken', 0.68],
    ['3 lb pork spare ribs', 0.7], ['2 lb baby back ribs', 0.7], ['2 lb bone-in beef ribs', 0.84],
  ])('%s', (line, share) => expect(edibleShare(line)).toBe(share));

  it.each([
    '2 lb boneless chicken wings', '1 lb boneless skinless chicken thighs', '1 lb chicken thighs', '2 chicken breasts, 400 g', '2 lb bone-in chicken breast',
    '1 lb cooked chicken wing meat only', '1 lb ground chicken wings', '4 cups chicken wing broth', '2 tbsp chicken wing sauce', '1 tbsp wing seasoning',
    '200 g drumstick pods', '100 g hot sauce for wings', '30 g butter, for the wings', '15 g baking powder (for the chicken wings)', '20 g flour to coat the wings', '500 g cauliflower wings', '200 g tofu wings', '2 lb ground chicken wings', '1 lb shredded chicken wing', '30 g wing dry rub', '2 tbsp wing hot sauce', '60 g baby back ribs rub', '15 g chicken drumstick spice mix', '200 g cooked chicken wing meat', '300 g picked chicken wings meat', '2 lb turkey wings', '4 lb whole chicken breasts', '3 ribs celery, 100 g', '1 lb bone-in short ribs', '500 g flour', 'green marinade seasoning',
  ])('leaves "%s" alone', line => expect(edibleShare(line)).toBeNull());
});
