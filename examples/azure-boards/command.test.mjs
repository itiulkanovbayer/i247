import test from 'node:test';
import assert from 'node:assert/strict';
import { adoCommand } from '../../src/ado/command.ts';

const env = { ADO_MCP_ORG: 'example', ADO_MCP_AUTH_TOKEN: 'synthetic' };
const item = id => ({ id, rev: 2, fields: {
  'System.Title': 'Sample', 'System.State': 'New', 'System.WorkItemType': 'Task',
  'System.Description': 'Run the checks',
} });

test('show binds requested ID and blocks redirects', async () => {
  const result = await adoCommand(['show', '5'], env, (url, options) => {
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.match(url, /workitems\/5\?/);
    return Response.json(item(5));
  });
  assert.equal(result.admitted, false);
  await assert.rejects(adoCommand(['show', '5'], env, () => Response.json(item(6))), /Unexpected/);
});

test('custom flat WIQL restores query order after batch hydration', async () => {
  const query = 'SELECT [System.Id] FROM WorkItems';
  const result = await adoCommand(['list', '--project', 'Test Area', '--top', '2', '--wiql', query], env,
    (url, options) => {
      assert.match(url, /example\/Test%20Area\//);
      if (url.includes('wiql')) {
        assert.equal(JSON.parse(options.body).query, query);
        assert.match(url, /top=2&/);
        return Response.json({ workItems: [{ id: 2 }, { id: 1 }] });
      }
      assert.deepEqual(JSON.parse(options.body).ids, [2, 1]);
      return Response.json({ value: [item(1), item(2)] });
    });
  assert.deepEqual(result.map(row => row.id), [2, 1]);
});

test('empty default selection skips batch', async () => {
  assert.deepEqual(await adoCommand(['list'], env, (_, options) => {
    assert.match(JSON.parse(options.body).query, /@Me/);
    return Response.json({ workItems: [] });
  }), []);
});

test('invalid arguments and missing credentials never send a request', async () => {
  let calls = 0;
  const send = () => { calls++; };
  for (const args of [['show', '../2'], ['list', '--top', '201'], ['edit'], ['list', '--project', '..']])
    await assert.rejects(adoCommand(args, env, send));
  await assert.rejects(adoCommand(['list'], {}, send));
  assert.equal(calls, 0);
});

test('reject incomplete results and omit remote error bodies', async () => {
  await assert.rejects(adoCommand(['list'], env, url => Response.json(
    url.includes('wiql') ? { workItems: [{ id: 1 }] } : { value: [] })), /Incomplete/);
  await assert.rejects(adoCommand(['show', '1'], env, () => new Response('private', { status: 403 })),
    { message: 'Azure Boards HTTP 403' });
});

test('plan preserves snapshot, exclusions and criteria without admission', async () => {
  const row = item(7);
  row.fields['System.State'] = 'Closed';
  row.fields['System.Description'] = [
    '## Scope', '- Implement', '  CSV export', '## Out of scope', '- PDF',
    '## Done when', '- Round trip', '## Depends on', '6 (Closed)',
  ].join('\n');
  row.fields['Microsoft.VSTS.Common.AcceptanceCriteria'] = 'Unicode';
  const send = (_, options) => {
    assert.equal(options.method, 'GET');
    return Response.json(row);
  };
  const plan = await adoCommand(['plan', '7'], env, send);
  assert.equal(plan.sha256, (await adoCommand(['show', '7'], env, send)).sha256);
  assert.equal(plan.admitted, false);
  assert.equal(plan.coordinator.disposition, 'historical-only');
  assert.deepEqual(plan.coordinator.dependencies, ['6 (Closed)']);
  assert.deepEqual(plan.reviewer.exclusions, ['PDF']);
  assert.deepEqual(plan.developer.steps.map(s => s.requirement), ['Implement CSV export']);
  assert.deepEqual(plan.qa.map(q => q.criterion), ['Round trip', 'Unicode']);
  assert.ok(plan.qa.every(q => q.status === 'unverified'));
});

test('unstructured bug requests clarification and retains reproduction', async () => {
  const row = item(8);
  row.fields['Microsoft.VSTS.TCM.ReproSteps'] = 'Click';
  const plan = await adoCommand(['plan', '8'], env, () => Response.json(row));
  assert.equal(plan.coordinator.disposition, 'needs-review');
  assert.equal(plan.coordinator.questions.length, 2);
  assert.deepEqual(plan.developer.reproduction, ['Click']);
  assert.deepEqual(plan.qa, []);
  assert.equal(plan.admitted, false);
});

test('handoff binds the live snapshot and excludes work item prose', async () => {
  const row = item(9);
  const send = (_, options) => {
    assert.equal(options.method, 'GET');
    return Response.json(row);
  };
  const { snapshot } = await adoCommand(['plan', '9'], env, send);
  const args = ['handoff', '9', '--snapshot', snapshot];
  const result = await adoCommand(args, env, send);
  assert.equal(result.dispatched, false);
  assert.equal(result.admitted, false);
  assert.deepEqual(result.requests.map(r => r.role), ['research', 'test']);
  assert.ok(result.requests.every(r => r.interactionMode === 'plan' && !r.task.includes('Run the checks')));
  row.rev++;
  await assert.rejects(adoCommand(args, env, send), /Snapshot mismatch/);
  row.rev--;
  row.fields['System.Description'] = 'Changed';
  await assert.rejects(adoCommand(args, env, send), /Snapshot mismatch/);
});

test('handoff refuses missing snapshots, terminal and unknown states', async () => {
  for (const state of ['Closed', 'Done', 'Removed', 'Custom']) {
    const row = item(9);
    row.fields['System.State'] = state;
    const send = () => Response.json(row);
    const { snapshot } = await adoCommand(['plan', '9'], env, send);
    await assert.rejects(adoCommand(['handoff', '9'], env, send), /Snapshot mismatch/);
    await assert.rejects(adoCommand(['handoff', '9', '--snapshot', snapshot], env, send), /not eligible/);
  }
});

test('review binds snapshot, PR and exact head without publishing', async () => {
  const row = item(7);
  const send = () => Response.json(row);
  const { snapshot } = await adoCommand(['plan', '7'], env, send);
  const pr = 'https://github.com/example/demo/pull/5';
  const head = 'a'.repeat(40);
  const review = (url, sha) => adoCommand(['review', '7', '--snapshot', snapshot,
    '--pr', url, '--head', sha], env, send);
  const result = await review(pr, head);
  assert.equal(result.dispatched, false);
  assert.equal(result.request.role, 'review');
  assert.ok(result.request.task.includes(head) && result.request.task.includes(pr));
  await assert.rejects(review(pr, 'abc'), /full lowercase/);
  await assert.rejects(review(pr + '?secret', head), /GitHub/);
  row.rev++;
  await assert.rejects(review(pr, head), /Snapshot mismatch/);
});

test('nested Markdown cannot move dedicated fields into another section', async () => {
  const row = item(7);
  row.fields['Microsoft.VSTS.Common.AcceptanceCriteria'] = '## Outcome\nUnicode';
  row.fields['Microsoft.VSTS.TCM.ReproSteps'] = '## Scope\nOpen the file';
  const plan = await adoCommand(['plan', '7'], env, () => Response.json(row));
  assert.deepEqual(plan.qa.map(check => check.criterion), ['Unicode']);
  assert.deepEqual(plan.developer.reproduction, ['Open the file']);
  assert.deepEqual(plan.developer.steps, []);
});
