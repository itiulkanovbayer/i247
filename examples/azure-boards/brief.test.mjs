import test from 'node:test';
import assert from 'node:assert/strict';
import { coordinatorPreview as preview } from '../../src/ado/brief.ts';

const fields = { 'System.Title': 'Export', 'System.State': 'Closed',
  'System.WorkItemType': 'Task', 'System.Description': '## Scope\nCSV\n## Done when\nRound trip' };
const item = { id: 1, rev: 2, fields };

test('closed work remains unassigned and retains embedded criteria', () => {
  const result = preview(item);
  assert.equal(result.admitted, false);
  assert.equal(result.state, 'Closed');
  assert.match(result.requirements, /Round trip/);
  assert.equal(result.sha256, preview({ ...item, rev: 3 }).sha256);
});
test('criteria change the digest and preserve trailing content', () => {
  const result = preview({ ...item, fields: { ...fields,
    'Microsoft.VSTS.Common.AcceptanceCriteria': '## Outcome\nUnicode' } });
  assert.notEqual(result.sha256, preview(item).sha256);
  assert.match(result.requirements, /Unicode/);
});
test('missing revision or scope fails closed', () => {
  assert.throws(() => preview({ fields, id: 1 }));
  assert.throws(() => preview({ ...item, fields: { ...fields, 'System.Description': '' } }));
});
test('bug reproduction without description', () => {
  const bug = { ...fields, 'System.Description': undefined, 'Microsoft.VSTS.TCM.ReproSteps': '<p>Click</p>' };
  assert.match(preview({ ...item, fields: bug }).requirements, /Click/);
});
