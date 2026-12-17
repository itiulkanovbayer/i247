import { runMain } from './cli/main-entry.js';

const [, , ...args] = process.argv;
if (args[0] === '--default-config' && args[2] === 'ado') args.splice(0, 2);
if (args[0] === 'ado') await (await import('./ado/command.js')).runAdo(args.slice(1));
else await runMain(args, import.meta.url);
