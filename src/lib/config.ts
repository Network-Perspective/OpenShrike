import fs from 'node:fs/promises';
import path from 'node:path';
import {z} from 'zod';
import {
  CONFIG_DIRECTORY_NAME,
  CONFIG_FILE_NAME,
  DEFAULT_AGENT_NAME,
  DEFAULT_FIX_AGENT_NAME,
  DEFAULT_FIX_MODEL,
  DEFAULT_MODEL
} from './constants.js';
import {findToolRoot} from './project-root.js';

const ENV_PATTERN = /\$\{([A-Z0-9_]+)\}/g;
const OPENCODE_ENV_PATTERN = /\{env:([A-Z0-9_]+)\}/g;

export type RuntimePermissionProfile = Record<string, string>;

export interface RuntimeModelConfig {
  name?: string;
  [key: string]: unknown;
}

export interface RuntimeProviderConfig {
  env?: string[];
  options?: Record<string, unknown>;
  models?: Record<string, RuntimeModelConfig>;
  [key: string]: unknown;
}

export interface RuntimeAgentConfig {
  description?: string;
  model?: string;
  permission?: RuntimePermissionProfile;
  [key: string]: unknown;
}

export interface RuntimeConfig {
  $schema?: string;
  model?: string;
  provider?: Record<string, RuntimeProviderConfig>;
  permission?: RuntimePermissionProfile;
  agent?: Record<string, RuntimeAgentConfig>;
  [key: string]: unknown;
}

const runtimeConfigSchema = z
  .object({
    $schema: z.string().optional(),
    model: z.string().optional(),
    provider: z
      .record(
        z.string(),
        z
          .object({
            env: z.array(z.string()).optional(),
            options: z.record(z.string(), z.unknown()).optional(),
            models: z.record(z.string(), z.object({name: z.string().optional()}).passthrough()).optional()
          })
          .passthrough()
      )
      .optional(),
    permission: z.record(z.string(), z.string()).optional(),
    agent: z
      .record(
        z.string(),
        z
          .object({
            description: z.string().optional(),
            model: z.string().optional(),
            permission: z.record(z.string(), z.string()).optional()
          })
          .passthrough()
      )
      .optional()
  })
  .passthrough();

export interface LoadedRuntimeConfig {
  configPath: string;
  config: RuntimeConfig;
  requiredEnvVars: string[];
  missingEnvVars: string[];
}

export interface RuntimeEnvironment {
  path: string;
  openCodeBinary?: string;
  nodeBinary?: string;
  openCodeDatabasePath: string;
}

export function getDefaultConfigPath(cwd = process.cwd()): string {
  return path.join(cwd, CONFIG_DIRECTORY_NAME, CONFIG_FILE_NAME);
}

export async function loadRuntimeConfig(
  configPath = getDefaultConfigPath(),
  options?: {
    agent?: string | undefined;
    model?: string | undefined;
    fixAgent?: string | undefined;
    fixModel?: string | undefined;
  }
): Promise<LoadedRuntimeConfig> {
  const absolutePath = path.resolve(configPath);
  const raw = await fs.readFile(absolutePath, 'utf8');
  return parseRuntimeConfigContent(raw, absolutePath, options);
}

export function parseRuntimeConfigContent(
  raw: string,
  configPath: string,
  options?: {
    agent?: string | undefined;
    model?: string | undefined;
    fixAgent?: string | undefined;
    fixModel?: string | undefined;
  }
): LoadedRuntimeConfig {
  const parsed = runtimeConfigSchema.parse(JSON.parse(raw)) as RuntimeConfig;

  const placeholderVars = collectEnvPlaceholders(parsed);
  const declaredVars = collectDeclaredEnvVars(parsed);
  const requiredEnvVars = [...new Set(stripOptionalAzureEnvVars(parsed, [...placeholderVars, ...declaredVars]))].sort();

  const missingEnvVars = requiredEnvVars.filter(name => !process.env[name]);
  const resolved = resolveEnvPlaceholders(parsed);

  const runtimeConfig = ensureShrikeAgents(normalizeRuntimeConfig(resolved as RuntimeConfig), options);
  return {
    configPath,
    config: runtimeConfig,
    requiredEnvVars,
    missingEnvVars
  };
}

function buildPermissionProfile(edit: 'allow' | 'deny'): RuntimePermissionProfile {
  return {
    bash: 'allow',
    edit,
    webfetch: 'deny',
    doom_loop: 'deny',
    external_directory: 'deny'
  };
}

export function buildDefaultOpencodeConfig(options?: {
  model?: string | undefined;
  fixModel?: string | undefined;
  agent?: string | undefined;
  fixAgent?: string | undefined;
}): RuntimeConfig {
  const scanModel = options?.model ?? DEFAULT_MODEL;
  const fixModel = options?.fixModel ?? scanModel ?? DEFAULT_FIX_MODEL;
  const scanAgentName = options?.agent ?? DEFAULT_AGENT_NAME;
  const fixAgentName = options?.fixAgent ?? DEFAULT_FIX_AGENT_NAME;
  const permission = buildPermissionProfile('deny');
  const fixPermission = buildPermissionProfile('allow');

  return {
    $schema: 'https://opencode.ai/config.json',
    model: scanModel,
    permission,
    agent: {
      [scanAgentName]: {
        description: 'Runs OpenShrike checks in a read-only review session.',
        model: scanModel,
        permission
      },
      [fixAgentName]: {
        description: 'Fixes a single OpenShrike finding and may edit repository files.',
        model: fixModel,
        permission: fixPermission
      }
    }
  };
}

export function serializeConfig(config: RuntimeConfig): string {
  return JSON.stringify(config, null, 2);
}

export function readRuntimeEnvironment(env: NodeJS.ProcessEnv = process.env): RuntimeEnvironment {
  const openCodeBinary = trimEnvironmentValue(env.OPENSHRIKE_OPENCODE_BINARY);
  const nodeBinary = trimEnvironmentValue(env.OPENSHRIKE_NODE_BINARY);

  return {
    path: env.PATH ?? '',
    ...(openCodeBinary ? {openCodeBinary} : {}),
    ...(nodeBinary ? {nodeBinary} : {}),
    openCodeDatabasePath: trimEnvironmentValue(env.OPENSHRIKE_OPENCODE_DB) ?? ':memory:'
  };
}

export function ensureLocalNodeBinsOnPath(environment: RuntimeEnvironment): RuntimeEnvironment {
  const toolRoot = findToolRoot();
  const binDirectory = path.join(toolRoot, 'node_modules', '.bin');
  const segments = environment.path.split(path.delimiter).filter(Boolean);

  if (segments.includes(binDirectory)) {
    return environment;
  }

  return {
    ...environment,
    path: [binDirectory, ...segments].join(path.delimiter)
  };
}

export function toProcessEnvironment(environment: RuntimeEnvironment): NodeJS.ProcessEnv {
  return {
    PATH: environment.path,
    OPENSHRIKE_OPENCODE_DB: environment.openCodeDatabasePath,
    ...(environment.openCodeBinary ? {OPENSHRIKE_OPENCODE_BINARY: environment.openCodeBinary} : {}),
    ...(environment.nodeBinary ? {OPENSHRIKE_NODE_BINARY: environment.nodeBinary} : {})
  };
}

function ensureShrikeAgents(
  config: RuntimeConfig,
  options?: {
    agent?: string | undefined;
    model?: string | undefined;
    fixAgent?: string | undefined;
    fixModel?: string | undefined;
  }
): RuntimeConfig {
  const defaultModel = options?.model?.trim() || config.model || DEFAULT_MODEL;
  const fixModel = options?.fixModel?.trim()
    || config.agent?.[DEFAULT_FIX_AGENT_NAME]?.model
    || DEFAULT_FIX_MODEL;
  const agentName = options?.agent?.trim() || DEFAULT_AGENT_NAME;
  const fixAgentName = options?.fixAgent?.trim() || DEFAULT_FIX_AGENT_NAME;
  const defaultAgentConfig: RuntimeAgentConfig =
    config.agent?.[agentName]
    ?? config.agent?.[DEFAULT_AGENT_NAME]
    ?? buildDefaultAgentConfig(defaultModel, config.permission);
  const defaultFixAgentConfig: RuntimeAgentConfig =
    config.agent?.[fixAgentName]
    ?? config.agent?.[DEFAULT_FIX_AGENT_NAME]
    ?? {
      ...buildDefaultAgentConfig(fixModel, buildPermissionProfile('allow')),
      description: 'Fixes a single OpenShrike finding and may edit repository files.'
    };
  const agent = {
    ...config.agent,
    [agentName]: {
      ...defaultAgentConfig,
      model: options?.model?.trim() || defaultAgentConfig.model || defaultModel
    },
    [fixAgentName]: {
      ...defaultFixAgentConfig,
      model: options?.fixModel?.trim() || defaultFixAgentConfig.model || fixModel,
      permission: defaultFixAgentConfig.permission ?? buildPermissionProfile('allow')
    }
  };

  return {
    ...config,
    model: defaultModel,
    agent
  };
}

function buildDefaultAgentConfig(
  model: string,
  permission: RuntimeConfig['permission']
): RuntimeAgentConfig {
  return {
    description: 'Runs OpenShrike checks in a read-only review session.',
    model,
    ...(permission ? {permission} : {})
  };
}

function collectEnvPlaceholders(value: unknown): string[] {
  const found = new Set<string>();

  visit(value, node => {
    if (typeof node !== 'string') {
      return;
    }

    collectPlaceholderMatches(node, ENV_PATTERN, found);
    collectPlaceholderMatches(node, OPENCODE_ENV_PATTERN, found);
  });

  return [...found];
}

function collectDeclaredEnvVars(config: RuntimeConfig): string[] {
  const result = new Set<string>();
  for (const provider of Object.values(config.provider ?? {})) {
    for (const envVar of provider?.env ?? []) {
      if (envVar) {
        result.add(envVar);
      }
    }
  }

  return [...result];
}

function stripOptionalAzureEnvVars(config: RuntimeConfig, envVars: string[]): string[] {
  const azureOptions = config.provider?.azure?.options;
  if (
    !azureOptions ||
    typeof azureOptions !== 'object' ||
    typeof (azureOptions as Record<string, unknown>).baseURL !== 'string'
  ) {
    return envVars;
  }

  return envVars.filter(value => value !== 'OPENSHRIKE_AZURE_OPENAI_API_VERSION');
}

function normalizeRuntimeConfig(config: RuntimeConfig): RuntimeConfig {
  if (!config.provider?.azure) {
    return config;
  }

  const azureProvider = config.provider.azure;
  const options =
    azureProvider.options && typeof azureProvider.options === 'object'
      ? {...(azureProvider.options as Record<string, unknown>)}
      : null;

  if (!options) {
    return config;
  }

  if (typeof options.baseURL === 'string') {
    const resourceName = extractAzureResourceName(options.baseURL);
    if (resourceName) {
      options.resourceName = resourceName;
      delete options.baseURL;
    } else {
      options.baseURL = normalizeAzureBaseUrl(options.baseURL);
    }
  }

  if ('resourceName' in options) {
    delete options.apiVersion;
  }

  if (options.queryParams && typeof options.queryParams === 'object') {
    const queryParams = {...(options.queryParams as Record<string, unknown>)};
    delete queryParams['api-version'];
    if (Object.keys(queryParams).length === 0) {
      delete options.queryParams;
    } else {
      options.queryParams = queryParams;
    }
  }

  return {
    ...config,
    provider: {
      ...config.provider,
      azure: {
        ...azureProvider,
        options
      }
    }
  };
}

function normalizeAzureBaseUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return trimmed;
  }

  const withoutTrailingSlash = trimmed.replace(/\/+$/, '');
  if (/\/openai\/v1$/i.test(withoutTrailingSlash)) {
    return `${withoutTrailingSlash}/`;
  }

  if (/\/openai(?:\/.*)?$/i.test(withoutTrailingSlash)) {
    return `${withoutTrailingSlash.replace(/\/openai(?:\/.*)?$/i, '/openai/v1')}/`;
  }

  return `${withoutTrailingSlash}/openai/v1/`;
}

function extractAzureResourceName(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  try {
    const url = new URL(trimmed);
    const match = /^([^.]+)\.openai\.azure\.com$/i.exec(url.hostname);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function resolveEnvPlaceholders<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => resolveEnvPlaceholders(item)) as T;
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value).map(([key, item]) => [key, resolveEnvPlaceholders(item)]);
    return Object.fromEntries(entries) as T;
  }

  if (typeof value === 'string') {
    return value
      .replaceAll(ENV_PATTERN, (_, envVar: string) => process.env[envVar] ?? `\${${envVar}}`)
      .replaceAll(OPENCODE_ENV_PATTERN, (_, envVar: string) => process.env[envVar] ?? `{env:${envVar}}`) as T;
  }

  return value;
}

function trimEnvironmentValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

function collectPlaceholderMatches(
  value: string,
  pattern: RegExp,
  found: Set<string>
): void {
  for (const match of value.matchAll(pattern)) {
    if (match[1]) {
      found.add(match[1]);
    }
  }
}

function visit(value: unknown, callback: (value: unknown) => void): void {
  callback(value);

  if (Array.isArray(value)) {
    for (const item of value) {
      visit(item, callback);
    }
    return;
  }

  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) {
      visit(item, callback);
    }
  }
}
