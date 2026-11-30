import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

function toNumber(value) {
  if (value === undefined || value === null) return value;
  const n = Number(value);
  return Number.isNaN(n) ? value : n;
}

export function parseArgv(argv) {
  const input = Array.isArray(argv) ? argv : [];
  const flags = {};
  const positionals = [];

  for (let i = 0; i < input.length; i++) {
    const token = input[i];

    if (token === '--json') {
      flags.json = true;
      continue;
    }
    if (token === '--interrupt') {
      flags.interrupt = true;
      continue;
    }
    if (token === '--wait' || token === '--lines' || token === '--index' || token === '--max') {
      const key = token.slice(2);
      flags[key] = toNumber(input[++i]);
      continue;
    }
    if (token.startsWith('--wait=') || token.startsWith('--lines=') || token.startsWith('--index=') || token.startsWith('--max=')) {
      const eq = token.indexOf('=');
      const key = token.slice(2, eq);
      flags[key] = toNumber(token.slice(eq + 1));
      continue;
    }
    if (token === '--title' || token === '--name' || token === '--stack' || token === '--content' || token === '--append' || token === '--target' || token === '--selector' || token === '--path') {
      const key = token.slice(2);
      flags[key] = input[++i];
      continue;
    }
    if (token.startsWith('--title=') || token.startsWith('--name=') || token.startsWith('--stack=') || token.startsWith('--content=') || token.startsWith('--append=') || token.startsWith('--target=') || token.startsWith('--selector=') || token.startsWith('--path=')) {
      const eq = token.indexOf('=');
      const key = token.slice(2, eq);
      flags[key] = token.slice(eq + 1);
      continue;
    }

    positionals.push(token);
  }

  const command = positionals.shift() || '';
  const args = {};

  if (flags.json === true) args.json = true;
  if (flags.interrupt === true) args.interrupt = true;
  if (flags.wait !== undefined) args.wait = flags.wait;
  if (flags.lines !== undefined) args.lines = flags.lines;
  if (flags.index !== undefined) args.index = flags.index;
  if (flags.max !== undefined) args.max = flags.max;
  if (flags.selector !== undefined) args.selector = flags.selector;
  if (flags.title !== undefined) args.title = flags.title;
  if (flags.name !== undefined) args.name = flags.name;
  if (flags.stack !== undefined) args.stack = flags.stack;
  if (flags.content !== undefined) args.content = flags.content;
  if (flags.append !== undefined) args.append = flags.append;
  if (flags.target !== undefined) args.target = flags.target;
  if (flags.path !== undefined) args.path = flags.path;

  switch (command) {
    case 'list':
      break;

    case 'agents':
    case 'self':
    case 'context':
    case 'briefing':
      break;

    case 'update': {
      const action = positionals.shift();
      if (action) args.action = action;
      break;
    }

    case 'control': {
      args.action = positionals.shift() || 'focus';
      const target = flags.target !== undefined ? flags.target : positionals.shift();
      if (target !== undefined) args.target = String(target);
      const text = positionals.join(' ');
      if (text) args.text = text;
      break;
    }

    case 'flow': {
      args.description = positionals.join(' ');
      break;
    }

    case 'ask': {
      const target = positionals.shift();
      if (target !== undefined) args.target = target;
      args.prompt = positionals.join(' ');
      break;
    }

    case 'interrupt': {
      const target = flags.target !== undefined ? flags.target : positionals.shift();
      if (target !== undefined) args.target = String(target);
      break;
    }

    case 'rename': {
      const target = flags.target !== undefined
        ? String(flags.target)
        : positionals.length > 1 ? String(positionals.shift()) : '@me';
      const name = flags.name !== undefined ? String(flags.name)
        : flags.title !== undefined ? String(flags.title)
        : positionals.join(' ');
      args.target = target;
      args.name = name;
      delete args.title;
      break;
    }

    case 'say': {
      const target = positionals.shift();
      if (target !== undefined) args.target = target;
      args.text = positionals.join(' ');
      break;
    }

    case 'check': {
      const target = positionals.shift();
      if (target !== undefined) args.target = target;
      break;
    }

    case 'send': {
      const target = flags.target !== undefined ? flags.target : positionals.shift();
      if (target !== undefined) args.target = String(target);
      args.text = positionals.join(' ');
      break;
    }

    case 'reply': {
      const id = positionals.shift();
      if (id !== undefined) args.id = id;
      args.text = positionals.join(' ');
      break;
    }

    case 'inbox': {
      const target = flags.target !== undefined ? flags.target : positionals.shift();
      if (target !== undefined) args.target = String(target);
      break;
    }

    case 'recall': {
      args.query = positionals.join(' ');
      break;
    }

    case 'page': {
      const action = positionals.shift() || 'list';
      args.action = action;
      if (action === 'list') break;
      const target = flags.target !== undefined ? flags.target : positionals.shift();
      if (target !== undefined) args.target = String(target);
      if (action === 'find') {
        const term = positionals.join(' ');
        if (term) args.term = term;
      } else if (action === 'snapshot') {
        break;
      } else {
        const selector = positionals.shift();
        if (selector !== undefined && args.selector === undefined) args.selector = selector;
        const value = positionals.join(' ');
        if (value && args.text === undefined) args.text = value;
      }
      break;
    }

    case 'note': {
      const action = positionals.shift() || 'list';
      args.action = action;
      switch (action) {
        case 'list':
          break;
        case 'show': {
          const target = positionals.shift();
          if (target !== undefined) args.target = target;
          break;
        }
        case 'create': {
          const title = positionals.shift();
          if (title !== undefined && args.title === undefined) args.title = title;
          break;
        }
        case 'update': {
          const target = positionals.shift();
          if (target !== undefined) args.target = target;
          break;
        }
        case 'delete': {
          const target = positionals.shift();
          if (target !== undefined) args.target = target;
          break;
        }
        default:
          break;
      }
      break;
    }

    case 'portal': {
      const action = positionals.shift() || 'list';
      args.action = action;
      switch (action) {
        case 'list':
          break;
        case 'create': {
          const url = positionals.shift();
          if (url !== undefined && args.url === undefined) args.url = url;
          break;
        }
        case 'goto': {
          const target = positionals.shift();
          if (target !== undefined) args.target = target;
          const url = positionals.shift();
          if (url !== undefined && args.url === undefined) args.url = url;
          break;
        }
        case 'reload':
        case 'close':
        case 'focus': {
          const target = positionals.shift();
          if (target !== undefined) args.target = target;
          break;
        }
        default:
          break;
      }
      break;
    }

    case 'obsidian': {
      const action = positionals.shift() || 'status';
      args.action = action;
      if (action === 'connect') {
        if (args.path === undefined) {
          const value = positionals.shift();
          if (value !== undefined) args.path = value;
        }
      } else if (action === 'create') {
        const title = flags.title !== undefined ? String(flags.title) : positionals.shift();
        if (title !== undefined && args.title === undefined) args.title = title;
      } else if (action === 'search') {
        const query = positionals.join(' ');
        if (query && args.query === undefined) args.query = query;
      } else if (!['status', 'disconnect', 'list', 'import'].includes(action)) {
        const target = flags.target !== undefined ? flags.target : positionals.shift();
        if (target !== undefined && args.target === undefined) args.target = String(target);
      }
      break;
    }

    default:
      break;
  }

  return { command, args };
}

function loadConnection() {
  if (process.env.MAESTRI_PORT && process.env.MAESTRI_TOKEN) {
    return {
      port: process.env.MAESTRI_PORT,
      token: process.env.MAESTRI_TOKEN,
      terminalId: process.env.MAESTRI_TERMINAL_ID || ''
    };
  }

  const base = process.env.USERPROFILE || os.homedir();
  const file = path.join(base, '.demaestro', 'cli.json');
  try {
    const raw = fs.readFileSync(file, 'utf8');
    const json = JSON.parse(raw);
    if (json && json.port && json.token) {
      return {
        port: String(json.port),
        token: String(json.token),
        terminalId: json.terminalId ? String(json.terminalId) : ''
      };
    }
  } catch {
    // ignore missing/invalid fallback file
  }
  return null;
}

async function request(conn, command, args) {
  const url = `http://127.0.0.1:${conn.port}/cli`;
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-demaestro-token': conn.token,
        'Authorization': `Bearer ${conn.token}`
      },
      body: JSON.stringify({
        token: conn.token,
        terminalId: conn.terminalId,
        command,
        args
      })
    });
  } catch {
    throw new Error('Nao foi possivel conectar ao Demaestro. Abra um terminal no app Demaestro.');
  }

  let json;
  try {
    json = await response.json();
  } catch {
    throw new Error('Resposta invalida do Demaestro.');
  }

  if (!response.ok || !json || json.ok !== true) {
    throw new Error((json && json.error) || `Falha na requisicao (${response.status}).`);
  }
  return json.data;
}

export function printResult(command, args, data) {
  if (args && args.json) {
    console.log(JSON.stringify(data, null, 2));
    return;
  }
  if (typeof data === 'string') {
    console.log(data);
    return;
  }
  if (data === null || data === undefined) return;

  if (command === 'inbox' && Array.isArray(data)) {
    for (const m of data) {
      const ts = Number(m.ts);
      const when = Number.isFinite(ts) && ts > 0
        ? new Date(ts).toLocaleTimeString('pt-BR')
        : '--:--:--';
      console.log(`${m.id}  ${when}  ${m.from} -> ${m.to}: ${m.text}`);
    }
    return;
  }

  if (command === 'page') {
    if (Array.isArray(data)) {
      for (const p of data) console.log(`  - ${p.name || p.id}: ${p.url || ''}`);
      return;
    }
    const portal = data.portal || {};
    console.log(`Portal: ${portal.name || portal.id || ''}`);
    console.log(`Ação: ${data.action || ''}`);
    const result = data.result && typeof data.result === 'object' ? data.result : {};
    const labels = {
      title: 'Título', url: 'URL', heading: 'Título principal', text: 'Texto',
      error: 'Erro', target: 'Alvo', buttons: 'Botões', links: 'Links',
      inputs: 'Campos', forms: 'Formulários'
    };
    if (Array.isArray(result.matches)) {
      for (const m of result.matches) console.log(`  - ${m.tag || ''} ${m.selector || ''}: ${m.text || ''}`);
      return;
    }
    for (const [key, value] of Object.entries(result)) {
      if (value === undefined || value === null) continue;
      const label = labels[key] || key;
      if (Array.isArray(value)) console.log(`${label}: ${value.length}`);
      else if (typeof value === 'object') console.log(`${label}: ${JSON.stringify(value)}`);
      else console.log(`${label}: ${value}`);
    }
    return;
  }

  if (command === 'obsidian') {
    if (data && typeof data === 'object' && !Array.isArray(data) && 'connected' in data) {
      console.log(`Conectado: ${data.connected ? 'sim' : 'não'}${data.path ? ` (${data.path})` : ''}`);
      console.log(`Vault Obsidian: ${data.vault ? 'sim' : 'não'}`);
      console.log(`Notas: ${Number(data.noteCount) || 0}`);
      return;
    }
    if (Array.isArray(data)) {
      for (const note of data) console.log(`  - ${note.path || ''}: ${note.title || ''}`);
      return;
    }
  }

  if (command === 'rename' && data && typeof data === 'object') {
    const previous = data.previousTitle ? `${data.previousTitle} -> ` : '';
    console.log(`Renomeado: ${previous}${data.title || ''}${data.id ? ` (${data.id})` : ''}`);
    return;
  }

  if (command === 'list') {
    const agents = Array.isArray(data.agents) ? data.agents : [];
    const notes = Array.isArray(data.notes) ? data.notes : [];
    const portals = Array.isArray(data.portals) ? data.portals : [];
    console.log('Agents:');
    for (const a of agents) console.log(`  - ${a.name || a.id} (${a.status || 'unknown'})`);
    console.log('Notes:');
    for (const n of notes) console.log(`  - ${n.name || n.id}`);
    console.log('Portals:');
    for (const p of portals) console.log(`  - ${p.name || p.id}: ${p.url || ''}`);
    return;
  }

  for (const key of ['response', 'answer', 'output', 'text', 'content', 'message', 'result']) {
    if (typeof data[key] === 'string') {
      console.log(data[key]);
      return;
    }
  }

  console.log(JSON.stringify(data, null, 2));
}

export async function main(argv = process.argv.slice(2)) {
  const parsed = parseArgv(Array.isArray(argv) ? argv : process.argv.slice(2));
  const { command, args } = parsed;

  if (!command) {
    console.error('Uso: omaestri <comando> ...');
    console.error('Consciência: self, context, briefing, control focus|rename|message|interrupt <alvo>');
    process.exitCode = 1;
    process.exit(1);
    return;
  }

  const conn = loadConnection();
  if (!conn) {
    console.error('Nao foi possivel conectar ao Demaestro. Abra um terminal no app Demaestro.');
    process.exitCode = 1;
    process.exit(1);
    return;
  }

  try {
    const data = await request(conn, command, args);
    printResult(command, args, data);
  } catch (err) {
    console.error(err && err.message ? err.message : String(err));
    process.exitCode = 1;
    process.exit(1);
  }
}

export const run = main;

const isMain = import.meta.url === pathToFileURL(process.argv[1] || '').href;
if (isMain) {
  main().catch((err) => {
    console.error(err && err.message ? err.message : String(err));
    process.exitCode = 1;
    process.exit(1);
  });
}