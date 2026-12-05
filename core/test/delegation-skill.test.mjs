// The chief-of-staff skill states the scoped merge delegation (HITLD-872): its scope, the
// independent reviewer, the trailers, the record, and the digest's line on quick answers.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { NEVER_DELEGATED_TEXT } from '../lib/merge/delegation.mjs';

const text = readFileSync(
  new URL('../../skills/chief-of-staff/SKILL.md', import.meta.url),
  'utf8',
).replace(/\s+/g, ' ');

test('the chief-of-staff skill states the scoped delegation of code approvals', () => {
  for (const said of [
    '`Delegated-by: HITLD-159` trailer',
    'merge.pull_request.delegated_approvals',
    'A changed file under none of its subareas waits for the owner',
    `Never ${NEVER_DELEGATED_TEXT}, whatever the areas say`,
    '--delegated-by HITLD-855 --reviewed-by',
    'neither the executor that built the branch nor you',
    "Without a reviewer's verdict, or with any verdict but approve, stop and ask the owner",
    'standing certification of origin (HITLD-1095)',
    '`Approved-by: chief-of-staff`, `Delegated-by: HITLD-855` and `Reviewed-by: <the reviewer>`',
    '(`approved_by: chief-of-staff`)',
    "counts in none of the owner's approval figures",
    'took the recommended option within a minute',
    'if its entry is removed, narrowed so a changed file falls outside it, or its last day passes, or a changed file becomes public (merge.public_globs), before the queue merges it, the pull request waits for the owner',
  ]) {
    assert.ok(text.includes(said), said);
  }
});

test("the item's release note names what no delegation covers in the same words", () => {
  const dir = new URL('../../work/items/', import.meta.url);
  const name = readdirSync(dir).find((f) => f.startsWith('HITLD-872-'));
  assert.ok(name);
  const item = readFileSync(new URL(name, dir), 'utf8');
  const note = /^release_note: (.*)$/m.exec(item)?.[1] ?? '';
  assert.ok(note.includes(`never ${NEVER_DELEGATED_TEXT})`), note);
});
