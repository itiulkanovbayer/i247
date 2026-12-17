import { readFileSync } from 'node:fs';
import { coordinatorPreview } from '../../src/ado/brief.ts';

try {
  const item = JSON.parse(readFileSync(0, 'utf8'));
  console.log(JSON.stringify(coordinatorPreview(item), null, 2));
} catch {
  console.error('Expected one Azure Boards work item with identity, revision and requirements.');
  process.exitCode = 1;
}
