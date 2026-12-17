import { createHash } from 'node:crypto';
import { z } from 'zod';
import { requirementsText } from '../cli/markdown-source.js';

const required = z.string().trim().min(1);
const workItem = z.object({
  id: z.number().int().positive(),
  rev: z.number().int().positive(),
  fields: z.object({
    'System.Title': required,
    'System.State': required,
    'System.WorkItemType': required,
    'System.Description': z.string().default(''),
    'Microsoft.VSTS.Common.AcceptanceCriteria': z.string().default(''),
    'Microsoft.VSTS.TCM.ReproSteps': z.string().default(''),
  }),
});

// Indent every line so embedded headings cannot truncate the i247 snapshot.
export function coordinatorPreview(input: unknown) {
  const { id, rev, fields } = workItem.parse(input);
  const sections = [
    ['Description', fields['System.Description']],
    ['Reproduction', fields['Microsoft.VSTS.TCM.ReproSteps']],
    ['Acceptance criteria', fields['Microsoft.VSTS.Common.AcceptanceCriteria']],
  ].filter(([, value]) => value.trim());
  if (!sections.length) throw new Error('No requirements supplied');
  const title = fields['System.Title'];
  const body = [['Title', title], ...sections].map(([name, value]) =>
    name + '\n' + value.replace(/^/gm, '    ')).join('\n\n');
  const requirements = requirementsText(body);
  if (requirements !== body.trim()) throw new Error('Incomplete snapshot');
  return {
    source: 'azure-boards', id, rev, type: fields['System.WorkItemType'],
    state: fields['System.State'], mode: 'preview', admitted: false,
    requirements, sha256: createHash('sha256').update(requirements).digest('hex'),
  };
}
