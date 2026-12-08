import { cleanSubcategoryName, findSameName, subcategoryNameError } from './subcategories.js';

export const DEFAULT_EVENT_CATEGORIES = [
  'Navaratri', 'Dandiya', 'Garba Night', 'Concert', 'DJ Night',
  'Comedy Show', 'New Year Party', 'Festival', 'Workshop', 'Sports Event',
];

export const CUSTOM_EVENT_CATEGORY = '__custom__';

export function eventCategoryOptions(categories, existing) {
  const names = [...new Set([...categories.filter((name) => name !== 'Other' && name !== 'Others'), existing].filter(Boolean))];
  return [...names.map((name) => ({ value: name, label: name })), { value: CUSTOM_EVENT_CATEGORY, label: 'Others' }];
}

export function eventCategoryErrors(form, categories = DEFAULT_EVENT_CATEGORIES) {
  if (!String(form.category || '').trim()) return { category: 'Pick a category.' };
  if (form.category !== CUSTOM_EVENT_CATEGORY) return {};
  const invalid = subcategoryNameError(form.customCategory, 'event category');
  if (invalid) return { customCategory: invalid };
  const same = findSameName(form.customCategory, categories);
  return same ? { customCategory: `"${same}" already exists. Choose it from the category list.` } : {};
}

export function eventCategoryPayload(form) {
  return form.category === CUSTOM_EVENT_CATEGORY
    ? { category: 'Others', customCategory: cleanSubcategoryName(form.customCategory) }
    : { category: String(form.category || '').trim() };
}
