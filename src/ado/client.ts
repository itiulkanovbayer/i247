import { z } from 'zod';
import { coordinatorPreview } from './brief.js';

const timeoutMs = 30_000;
const text = z.string();
const id = z.int().positive();
const queryResult = z.object({ workItems: z.array(z.object({ id })) });
const fields = ['System.Title', 'System.State', 'System.WorkItemType'];
const batch = z.object({ value: z.array(z.object({
  id, rev: id, fields: z.record(z.string(), z.unknown()),
})) });

export class BoardsError extends Error {}

export function boards(org: string, project: string, token: string, send = fetch) {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(org) || !token || /^(\.|\.\.)$|[\\/]/.test(project))
    throw new BoardsError('Check ADO_MCP_ORG, ADO_MCP_AUTH_TOKEN and project.');
  const scope = project ? encodeURIComponent(project) + '/' : '';
  const root = 'https://dev.azure.com/' + org + '/' + scope + '_apis/wit/';
  async function read(route: string, body?: object): Promise<unknown> {
    const response = await send(root + route + 'api-version=7.1', {
      method: body ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(timeoutMs),
      headers: { Authorization: 'Basic ' + Buffer.from(':' + token).toString('base64'),
        'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new BoardsError('Azure Boards HTTP ' + response.status);
    const data: unknown = await response.json();
    return data;
  }
  return {
    async show(number: number) {
      const item = coordinatorPreview(await read('workitems/' + id.parse(number) + '?'));
      if (item.id !== number) throw new BoardsError('Unexpected work item ID.');
      return { organization: org, ...item };
    },
    async list(query: string, limit: number) {
      const result = await read('wiql?$top=' + limit + '&', { query });
      const ids = queryResult.parse(result).workItems.map(row => row.id);
      if (!ids.length) return [];
      const rows = batch.parse(await read('workitemsbatch?', { ids, fields })).value;
      return ids.map(number => {
        const row = rows.find(item => item.id === number);
        if (!row) throw new BoardsError('Incomplete work item batch.');
        const [title, state, type] = fields.map(key => text.parse(row.fields[key]));
        return { organization: org, id: number, rev: row.rev, title, state, type };
      });
    },
  };
}
