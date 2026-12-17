import { observeLocalOrca, resolveCaller, type Caller } from '../ade/caller.js';
import { configCommandFlag } from '../config/source.js';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { discoverConfig } from '../config/discovery.js';
import { inspectConfig } from './config-inspection.js';
import type { CliContext } from '../cli/input.js';
import { cliCommand } from '../runtime/cli-command.js';
import { taskFieldsDriver } from '../task-fields/driver.js';
import { launcherSha } from '../runtime/launcher-version.js';
import { probe } from './process.js';
import { startupAdmission, startupFactory } from './startup-factory.js';
import { startupScheduleReport, targetedScheduleReport } from './startup-schedules.js';
import { startupOrca, type OrcaStartupReport } from './startup-orca.js';
import type { FactoryConfig } from '../config/config.js';

export interface StartupStep {
  step: string; checked: string; next: string; prompt?: string;
  orca?: { runtime: 'ready' | 'unknown'; caller: 'unverified' | 't3' | 'orca'; observation: string; config: string };
  orcaPlan?: OrcaStartupReport;
  hostAction?: { tool: 't3_thread_launch'; role: string; profile: FactoryConfig['profiles'][string];
    clientRequestId: string; bindingKey: string; root: string };
}
export const step = (name: string, checked: string, next: string): StartupStep => ({ step: name, checked, next });

/** Stop at the first missing prerequisite; never perform the suggested action. */
export async function inspectStartup(path?: string, caller = resolveCaller(), command = 'diagnostics'): Promise<StartupStep> {
  if (caller.backend === null && caller.reason) return callerRetry(caller.reason, path, command);
  const prerequisite = startupPrerequisite(caller, command);
  if (prerequisite) return prerequisite;
  const target = startupConfig(path, command);
  return 'step' in target ? target : planStartup(target.config, target.selector, caller, command);
}

function callerRetry(reason: string, path: string | undefined, command: string) {
  if (command === 'diagnostics') return step('ade-caller', reason, 'Verify the invoking ADE session and retry i247 diagnostics.');
  return step('ade-caller', `${reason} Verify the intended ADE from a live chat, then rerun the command below.`, `i247 startup${configCommandFlag(path)}`);
}

function startupConfig(path: string | undefined, command: string) {
  if (!path || !existsSync(path)) return command === 'startup'
    ? step('config', 'The selected configuration is missing.', `i247 setup${configCommandFlag(path)}`)
    : step('config', 'No target i247.yaml exists. init detects repository facts and asks before writing.', 'i247 init');
  const inspection = inspectConfig(path);
  if (!inspection.config) return step('config-check', inspection.problem!,
    command === 'startup' ? `i247 setup${configCommandFlag(path)}` : inspection.next!);
  return { config: inspection.config, selector: configCommandFlag(path).trimStart() };
}

function planStartup(config: FactoryConfig, selector: string, caller: Caller, command: string) {
  if (!config.githubReadiness) return step('readiness', 'No repository CI/publication contract is configured; reconcile githubReadiness in i247.yaml.', `i247 config reference`);
  try {
    const driver = taskFieldsDriver(config);
    const catalog = driver.catalog(config.githubReadiness.repository);
    for (const [, option] of Object.entries(driver.priorityOptions(config.priorities))) driver.option(catalog, option);
  } catch (error) { return step('task-fields', `Task fields or priority mappings are unavailable for tasks.driver: ${config.tasks.driver}. Use labels with configured mappings for personal repositories, or native where GitHub supports native fields. ${String(error)}`, `i247 config check ${selector}`); }
  if (caller.backend === 'orca') return inspectOrca(config, selector, caller);
  if (command === 'startup' && caller.backend !== 't3') return inspectUnlaunchedStartup(config, selector);
  return startupFactory(config, selector);
}

function inspectUnlaunchedStartup(config: FactoryConfig, selector: string) {
  const admission = startupAdmission(config, selector);
  if (typeof admission !== 'string') return admission;
  return step('ade-caller', 'The intended ADE is unverified. Rerun from a live host chat to verify the caller. For an explicit local Orca plan, add --ade orca to the command below.', `i247 startup ${selector}`);
}

async function inspectOrca(config: FactoryConfig, selector: string, caller: Caller, plan?: string) {
  const admission = startupAdmission(config, selector);
  if (typeof admission !== 'string') return admission;
  const host = observeLocalOrca();
  return host.command ? startupOrca(config, selector, admission, host.command, caller, plan)
    : step('ade-runtime', host.reason!, `i247 startup --ade orca ${selector}`);
}

async function explicitOrcaStartup(path: string, caller: Caller, plan?: string): Promise<StartupStep> {
  const host = observeLocalOrca();
  const orca: NonNullable<StartupStep['orca']> = {
    runtime: host.command ? 'ready' : 'unknown', caller: caller.backend ?? 'unverified', config: path,
    observation: host.reason ?? 'Local Orca runtime is ready.',
  };
  const target = startupConfig(path, 'startup');
  if ('step' in target) return { ...target, orca };
  const admission = startupAdmission(target.config, target.selector);
  if (typeof admission !== 'string') return { ...admission, orca };
  const result = host.command ? await startupOrca(target.config, target.selector, admission, host.command, caller, plan)
    : step('ade-runtime', 'Local Orca readiness is unknown.', `i247 startup --ade orca ${target.selector}`);
  return { ...result, orca };
}

export async function runStart({ command, values, output }: CliContext) {
  const path = values.config ?? discoverConfig();
  if (values.id) return targetedScheduleReport(path, values.id, output);
  if (values.ade === 'orca' || values['orca-plan']) {
    return renderStartup(await explicitOrcaStartup(resolve(path ?? 'i247.yaml'), resolveCaller(), values['orca-plan'] as string | undefined), output);
  }
  const result = await inspectStartup(path, resolveCaller(), command);
  if (path && ['schedules', 'done'].includes(result.step)) return startupScheduleReport(path, result, output);
  renderStartup(result, output);
}

export function renderStartup(result: StartupStep, output: CliContext['output']) {
  const orca = result.orca;
  const host = orca ? `config: ${orca.config}\nade: orca\nruntime: ${orca.runtime} — ${orca.observation}\ncaller: ${orca.caller}\n` : '';
  output(result, () => `${host}checked: ${result.checked}\nstep: ${result.step}\nnext: ${result.next}\n${result.orcaPlan ? renderOrcaReport(result.orcaPlan) : ''}${result.hostAction ? `host-action: ${JSON.stringify(result.hostAction)}\n` : ''}${result.prompt ? `prompt:\n${result.prompt}\n` : ''}`);
}

function renderOrcaReport(report: OrcaStartupReport) {
  const roles = report.roles.map(row => [
    `${row.role}: ${row.backend}; profile ${JSON.stringify(row.profile)}; schedule owner ${row.scheduleOwner}`,
    `chat: ${row.session?.sessionId ?? 'unobserved'}; workspace: ${row.workspaceId ?? 'unobserved'}; binding: ${row.binding}; briefing: ${row.briefing}; counterparts: ${row.counterparts}`,
    row.automationId && `automation: ${row.automationId}; tick delivery: ${JSON.stringify(row.runs)}`,
    row.next, row.prompt && `prompt:\n${row.prompt}`, row.recurring && `recurring prompt:\n${row.recurring}`,
  ].filter(Boolean).join('\n')).join('\n');
  return `installation: ${report.installation}\nlauncher: ${report.launcher}\ncaller observation: ${JSON.stringify(report.caller)}\nentrypoint: ${report.entrypoint}\ndeclared schedule owners: ${JSON.stringify(report.schedules)}\n${roles}\n${report.settings}\nplan example: ${JSON.stringify(report.example)}\nrecheck: ${report.retry}\n`;
}

function startupPrerequisite(caller: Caller, command: string): StartupStep | undefined {
  if (!probe('node', ['--version'])?.match(/^v(?:22\.(?:1[3-9]|[2-9]\d)|2[3-9]\.|[3-9]\d\.)/)) return step('node', 'Node.js >=22.13 is required by the installed runtime.', 'node --version');
  if (probe('gh', ['auth', 'status']) === undefined) return step('github', 'GitHub CLI authentication is unavailable.', 'gh auth login');
  if (needsT3(caller, command) && probe(cliCommand(['t3'])[0], ['--version']) === undefined) {
    return step('t3', 'T3 CLI is unavailable; install T3 Code and its CLI.', 't3 install');
  }
  if (command === 'startup') return undefined;
  if (launcherSha(args => probe('i247', args)) === undefined) return step('launcher', 'Installed i247 launcher was not found on PATH. Run this from the i247 source checkout.', 'make install');
  return undefined;
}

function needsT3(caller: Caller, command: string) {
  return command === 'startup' ? caller.backend === 't3' : caller.backend !== 'orca';
}
