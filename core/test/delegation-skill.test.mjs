// The chief-of-staff skill states the scoped merge delegation (HITLD-872): its scope, the
// independent reviewer, the trailers, the record, and the digest's line on quick answers.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const text = readFileSync(
  new URL('../../skills/chief-of-staff/SKILL.md', import.meta.url),
  'utf8',
).replace(/\s+/g, ' ');

test('the chief-of-staff skill states the scoped delegation of code approvals', () => {
  for (const said of [
    '`Delegated-by: HITLD-159` trailer',
    'merge.pull_request.delegated_approvals',
    'Never a guard, policy, rights, skill or design-rule change',
    '--delegated-by HITLD-855 --reviewed-by',
    'neither the executor that built the branch nor you',
    "Without a reviewer's verdict, or with any verdict but approve, stop and ask the owner",
    'standing certification of origin (HITLD-1095)',
    '`Approved-by: chief-of-staff`, `Delegated-by: HITLD-855` and `Reviewed-by: <the reviewer>`',
    '(`approved_by: chief-of-staff`)',
    "counts in none of the owner's approval figures",
    'took the recommended option within a minute',
  ]) {
    assert.ok(text.includes(said), said);
  }
});
