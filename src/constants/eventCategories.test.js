import test from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOM_EVENT_CATEGORY, DEFAULT_EVENT_CATEGORIES, eventCategoryErrors, eventCategoryOptions, eventCategoryPayload } from './eventCategories.js';

test('event forms show Others and retain an existing category while it is in review', () => {
  const options = eventCategoryOptions([...DEFAULT_EVENT_CATEGORIES, 'Other'], 'Open Mic Showcase');
  assert.deepEqual(options.at(-1), { value: CUSTOM_EVENT_CATEGORY, label: 'Others' });
  assert.ok(options.some((option) => option.value === 'Open Mic Showcase'));
});

test('a custom category needs a valid name that is distinct from the catalogue', () => {
  const options = [...DEFAULT_EVENT_CATEGORIES, 'Open Mic Showcase'];
  for (const customCategory of ['', '12345', '<show>', 'dj-NIGHT', 'Open  mic-showcase']) {
    assert.ok(eventCategoryErrors({ category: CUSTOM_EVENT_CATEGORY, customCategory }, options).customCategory);
  }
  assert.deepEqual(eventCategoryErrors({ category: CUSTOM_EVENT_CATEGORY, customCategory: 'Food Showcase' }, options), {});
});

test('the payload distinguishes a new custom category from a listed one', () => {
  assert.deepEqual(eventCategoryPayload({ category: CUSTOM_EVENT_CATEGORY, customCategory: '  Open   Mic ' }),
    { category: 'Others', customCategory: 'Open Mic' });
  assert.deepEqual(eventCategoryPayload({ category: 'Concert', customCategory: 'Open Mic' }), { category: 'Concert' });
});
