import type { boards } from './client.js';

type Snapshot = Awaited<ReturnType<ReturnType<typeof boards>['show']>>;
const headings = new Map([
  ['scope', 'implementation'], ['in scope', 'implementation'],
  ['out of scope', 'exclusions'], ['depends on', 'dependencies'],
  ['dependencies', 'dependencies'], ['done when', 'acceptance'],
  ['acceptance criteria', 'acceptance'], ['reproduction', 'reproduction'],
  ['description', 'context'], ['title', 'title'],
]);

// Preserve the original snapshot separately. Only classify explicit sections.
function sections(snapshot: string) {
  const groups = new Map<string, string[]>();
  let key = 'context';
  let description = false;
  for (const raw of snapshot.split(/\r?\n/)) {
    const line = raw.replace(/^ {4}/, '');
    if (!raw.trim()) continue;
    const field = !raw.startsWith('    ');
    if (field) description = raw === 'Description';
    const markdown = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
    if (markdown && !description && key !== 'title') continue;
    const heading = field ? raw : description && markdown;
    if (heading) {
      key = headings.get(heading.trim().toLowerCase()) ?? 'context';
      continue;
    }

    const items = groups.get(key) ?? [];
    const value = line.trim().replace(/^(?:[-*+] |\d+[.)] )/, '');
    if (/^\s/.test(line) && items.length) items[items.length - 1] += ' ' + value;
    else items.push(value);
    groups.set(key, items);
  }
  return (name: string) => groups.get(name) ?? [];
}

export function coordinatorPlan(item: Snapshot) {
  const get = sections(item.requirements);
  const scope = get('implementation');
  const criteria = get('acceptance');
  const exclusions = get('exclusions');
  const dependencies = get('dependencies');
  const questions = [];
  if (!scope.length) questions.push('Confirm implementation scope from the original requirements.');
  if (!criteria.length) questions.push('Define observable acceptance criteria.');
  if (dependencies.length) questions.push('Verify dependency status in the tracker.');
  const historical = /^(closed|done|removed)$/i.test(item.state);
  return {
    ...item, snapshot: [item.organization, item.id, item.rev, item.sha256].join(':'), title: get('title').join(' '),
    coordinator: { disposition: historical ? 'historical-only' : 'needs-review',
      dependencies, exclusions, questions, action: 'Recheck revision and requirements digest before admission.' },
    developer: { reproduction: get('reproduction'), steps: scope.map((requirement, index) =>
      ({ step: index + 1, requirement, evidence: 'Changed paths and targeted test results' })) },
    reviewer: { independent: true, checks: ['Compare diff against each scoped step and exclusion.',
      'Verify regression coverage and record the reviewed commit.'], exclusions },
    qa: criteria.map((criterion, index) => ({ check: index + 1, criterion,
      status: 'unverified', evidence: 'Expected and observed result, environment and proof reference' })),
  };
}
