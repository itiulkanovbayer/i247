import { handoff, reviewRequest } from './handoff.js';
import { coordinatorPlan } from './plan.js';
import { parseArgs } from 'node:util';
import { boards, BoardsError } from './client.js';

const showLength = 2, defaultLimit = 20, maxLimit = 200, failure = 2;
const help = `i247 ado show ID [--project PROJECT]
i247 ado plan ID [--project PROJECT]
i247 ado handoff ID --snapshot ORG:ID:REV:SHA256 [--project PROJECT]
i247 ado review ID --snapshot ORG:ID:REV:SHA256 --pr URL --head SHA [--project PROJECT]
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
    pr: { type: 'string' }, head: { type: 'string' },
    snapshot: { type: 'string' }, project: { type: 'string' }, wiql: { type: 'string' }, top: { type: 'string' },
  } });

  const project = values.project ?? env.ADO_PROJECT ?? '';
  const client = boards(env.ADO_MCP_ORG ?? '', project, env.ADO_MCP_AUTH_TOKEN ?? '', send);
  return route(client, positionals, values, project);
}

async function route(client: ReturnType<typeof boards>, positionals: string[],
  values: { snapshot?: string; wiql?: string; top?: string; pr?: string; head?: string }, project: string) {
  if (positionals[0] === 'review') {
    const [, number] = positionals;
    if (positionals.length !== showLength || !/^[1-9]\d*$/.test(number) ||
      values.wiql !== undefined || values.top !== undefined) throw new BoardsError(help);
    const plan = coordinatorPlan(await client.show(Number(number)));
    return reviewRequest(plan, values.snapshot, values.pr ?? '', values.head ?? '');
  }
  if (values.pr !== undefined || values.head !== undefined) throw new BoardsError(help);
  return execute(client, positionals, values, project);
}

async function execute(client: ReturnType<typeof boards>, positionals: string[],
  values: { snapshot?: string; wiql?: string; top?: string }, project: string) {
  const [verb, number] = positionals;
  if (verb !== 'handoff' && values.snapshot !== undefined) throw new BoardsError(help);
  if (['show', 'plan', 'handoff'].includes(verb) && positionals.length === showLength && /^[1-9]\d*$/.test(number)
    && values.wiql === undefined && values.top === undefined) {
    const item = await client.show(Number(number));
    if (verb === 'show') return item;
    const plan = coordinatorPlan(item);
    return verb === 'handoff' ? handoff(plan, values.snapshot) : plan;
  }
  return listItems(client, positionals, values, project);
}

function listItems(client: ReturnType<typeof boards>, positionals: string[],
  values: { wiql?: string; top?: string }, project: string) {
  const [verb] = positionals;
  const limit = Number(values.top ?? defaultLimit);
  const query = values.wiql ?? defaultQuery(project);
  if (verb !== 'list' || positionals.length !== 1 || !query.trim() ||
    !Number.isInteger(limit) || limit < 1 || limit > maxLimit) throw new BoardsError(help);
  return client.list(query, limit);
}

export async function runAdo(args: string[]) {
  try {
    const output = await adoCommand(args);
    console.log(typeof output === 'string' ? output : JSON.stringify(output, null, "  "));
  } catch (error) {
    console.error(error instanceof BoardsError ? error.message : 'Azure Boards request failed. Check arguments, connectivity and work item fields. See i247 ado --help.');
    process.exitCode = failure;
  }
}
