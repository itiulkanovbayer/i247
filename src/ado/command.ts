import { parseArgs } from 'node:util';
import { boards, BoardsError } from './client.js';

const help = `i247 ado show ID [--project PROJECT]
i247 ado list [--project PROJECT] [--wiql QUERY] [--top 1..200]
Set ADO_MCP_ORG and ADO_MCP_AUTH_TOKEN (raw PAT). Optional ADO_PROJECT.
Default query selects items assigned to @Me excluding Closed, Done and Removed.
Output is read-only JSON. Only flat WIQL queries are supported.`;

function defaultQuery(project: string) {
  const scope = project ? '[System.TeamProject] = @project AND ' : '';
  return 'SELECT [System.Id] FROM WorkItems WHERE ' + scope +
    "[System.AssignedTo] = @Me AND [System.State] NOT IN ('Closed','Done','Removed') ORDER BY [System.ChangedDate] DESC";
}

export async function adoCommand(args: string[], env = process.env, send = fetch) {
  if (!args.length || args.includes('--help')) return help;
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    project: { type: 'string' }, wiql: { type: 'string' }, top: { type: 'string' },
  } });
  const [verb, number] = positionals;
  const project = values.project ?? env.ADO_PROJECT ?? '';
  const client = boards(env.ADO_MCP_ORG ?? '', project, env.ADO_MCP_AUTH_TOKEN ?? '', send);
  if (verb === 'show' && positionals.length === 2 && /^[1-9]\d*$/.test(number)
    && values.wiql === undefined && values.top === undefined) return client.show(Number(number));
  const limit = Number(values.top ?? 20);
  const query = values.wiql ?? defaultQuery(project);
  if (verb !== 'list' || positionals.length !== 1 || !query.trim() ||
    !Number.isInteger(limit) || limit < 1 || limit > 200) throw new BoardsError(help);
  return client.list(query, limit);
}

export async function runAdo(args: string[]) {
  try {
    const output = await adoCommand(args);
    console.log(typeof output === 'string' ? output : JSON.stringify(output, null, 2));
  } catch (error) {
    console.error(error instanceof BoardsError ? error.message : 'Azure Boards request failed. Check arguments, connectivity and work item fields. See i247 ado --help.');
    process.exitCode = 2;
  }
}
