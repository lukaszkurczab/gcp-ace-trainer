import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

test('Progress empty state keeps one primary action when the plan card leads with "Set a goal" (D10)', () => {
  const source = readFileSync(new URL('./ProgressTab.tsx', import.meta.url), 'utf8');
  assert.match(source, /const emptyStateActionVariant = planOffersGoalSetup \? "secondary" : "primary";/u);
  const emptyState = source.slice(source.indexOf('{!model.hasData ? ('), source.indexOf('{onOpenGoal && !planOffersGoalSetup ? (', source.indexOf('{!model.hasData ? (')));
  assert.equal((emptyState.match(/<Button /gu) ?? []).length, 3);
  assert.equal((emptyState.match(/variant=\{emptyStateActionVariant\}>/gu) ?? []).length, 3);
});
