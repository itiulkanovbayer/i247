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
