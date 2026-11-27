import { PRESETS } from './types'
import type { AgentSummary, AppSettings, PresetId, TerminalStatus, Workspace } from './types'

export interface AgentPeer {
  id: string
  name: string
  preset: PresetId
  status: TerminalStatus
}

export interface AgentIdentity {
  id: string
  name: string
  preset: PresetId
  presetLabel: string
  role: string
  status: TerminalStatus
  workspaceId: string
  workspaceName: string
  nodeCount: number
  connectionCount: number
  capabilities: string[]
  peers: AgentPeer[]
}

export interface AgentIdentityInput {
  terminalId: string
  workspace: Pick<Workspace, 'id' | 'name' | 'nodes' | 'connections'>
  agents: AgentSummary[]
}

export interface EnvironmentContextInput {
  workspace: Pick<Workspace, 'id' | 'name' | 'nodes' | 'connections'>
  settings: Pick<AppSettings, 'busEnabled' | 'pageControlEnabled' | 'allowedOrigins' | 'cloudUrl' | 'cloudEmail'>
  detectedAgents: Array<{ name: string; available: boolean }>
  appVersion: string
  platform: string
  cloudStatus?: string
}

export interface EnvironmentContext {
  appVersion: string
  platform: string
  workspace: {
    id: string
    name: string
    nodes: number
    terminals: number
    notes: number
    portals: number
    connections: number
  }
  installedAgents: Array<{ name: string; available: boolean }>
  permissions: {
    busEnabled: boolean
    pageControlEnabled: boolean
    allowedOrigins: string[]
    cloudConfigured: boolean
    cloudConnected: boolean
  }
}

const CAPABILITIES = [
  'Consultar a própria identidade: `omaestri self` e `omaestri briefing`.',
  'Ler o ambiente: `omaestri context` e `omaestri agents`.',
  'Conversar com outros agentes: `omaestri ask <alvo> <texto>` e `omaestri inbox`.',
  'Criar fluxos: `omaestri flow "<descrição>"`.',
  'Criar notas e portais: `omaestri note ...` e `omaestri portal ...`.',
  'Administrar o canvas: `omaestri control focus|rename|message|interrupt <alvo>`.'
]

/** Identidade do agente chamador, com os demais terminais como colegas. */
export function buildAgentIdentity(input: AgentIdentityInput): AgentIdentity {
  const terminals = input.workspace.nodes.filter((node) => node.type === 'terminal')
  const match = terminals.find((node) => node.id === input.terminalId)
    ?? input.agents.find((agent) => agent.id === input.terminalId || agent.name === input.terminalId)
    ?? terminals[0]
    ?? input.agents[0]
  const preset: PresetId = match?.preset ?? 'shell'
  const presetLabel = PRESETS[preset]?.label ?? 'Shell'
  const others = terminals.filter((node) => node.id !== match?.id)

  return {
    id: match?.id ?? 'cli',
    name: match && 'title' in match ? match.title : match?.name ?? 'CLI',
    preset,
    presetLabel,
    role: `Agente ${presetLabel}`,
    status: match?.status ?? 'idle',
    workspaceId: input.workspace.id,
    workspaceName: input.workspace.name,
    nodeCount: input.workspace.nodes.length,
    connectionCount: input.workspace.connections.length,
    capabilities: [...CAPABILITIES],
    peers: others.map((node) => ({
      id: node.id,
      name: node.title,
      preset: node.preset,
      status: node.status
    }))
  }
}

/** Foto do ambiente em que o agente está executando. */
export function buildEnvironmentContext(input: EnvironmentContextInput): EnvironmentContext {
  const nodes = input.workspace.nodes
  return {
    appVersion: input.appVersion,
    platform: input.platform,
    workspace: {
      id: input.workspace.id,
      name: input.workspace.name,
      nodes: nodes.length,
      terminals: nodes.filter((node) => node.type === 'terminal').length,
      notes: nodes.filter((node) => node.type === 'note').length,
      portals: nodes.filter((node) => node.type === 'portal').length,
      connections: input.workspace.connections.length
    },
    installedAgents: input.detectedAgents,
    permissions: {
      busEnabled: input.settings.busEnabled,
      pageControlEnabled: input.settings.pageControlEnabled,
      allowedOrigins: [...input.settings.allowedOrigins],
      cloudConfigured: Boolean(input.settings.cloudUrl.trim()),
      cloudConnected: input.cloudStatus === 'connected'
    }
  }
}

/** Texto curto, em português, para o agente saber quem é e o que pode fazer. */
export function buildAwarenessBriefing(identity: AgentIdentity, context: EnvironmentContext): string {
  const peers = identity.peers.length
    ? identity.peers.map((peer) => `- ${peer.name} (${peer.id}, ${peer.preset}, ${peer.status})`).join('\n')
    : '- Nenhum outro agente neste workspace.'
  const agents = context.installedAgents.length
    ? context.installedAgents.map((agent) => `${agent.name}: ${agent.available ? 'disponível' : 'não encontrado'}`).join(', ')
    : 'nenhum verificado'

  return [
    `Você é ${identity.name} (${identity.id}), um agente ${identity.presetLabel} no Demaestro.`,
    `Seu papel: ${identity.role}. Status atual: ${identity.status}.`,
    `Você está no workspace "${identity.workspaceName}" (${identity.workspaceId}) com ${identity.nodeCount} nós e ${identity.connectionCount} conexões.`,
    `Outros agentes aqui:\n${peers}`,
    `Ambiente: Demaestro ${context.appVersion} em ${context.platform}. Terminais: ${context.workspace.terminals}; notas: ${context.workspace.notes}; portais: ${context.workspace.portals}.`,
    `Agentes instalados no PC: ${agents}.`,
    `Permissões: bus ${context.permissions.busEnabled ? 'ativo' : 'desativado'}, controle de portais ${context.permissions.pageControlEnabled ? 'ativo' : 'desativado'}, origens permitidas ${context.permissions.allowedOrigins.join(', ') || 'nenhuma'}, nuvem ${context.permissions.cloudConnected ? 'conectada' : 'não conectada'}.`,
    'O que você pode fazer:',
    ...identity.capabilities.map((capability) => `- ${capability}`),
    'Segurança: não execute comandos fora do workspace sem confirmação; nunca exponha MAESTRI_TOKEN; respeite allowedOrigins antes de publicar no bus.',
    'Comece consultando `omaestri self` e `omaestri briefing` sempre que precisar lembrar quem você é.'
  ].join('\n')
}
