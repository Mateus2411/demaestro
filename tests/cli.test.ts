import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgv, main, printResult } from '../cli/omaestri.mjs';

describe('parseArgv', () => {
  it('parses rename with target, self and flags', () => {
    expect(parseArgv(['rename', 'B', 'Orquestrador'])).toEqual({
      command: 'rename',
      args: { target: 'B', name: 'Orquestrador' }
    });
    expect(parseArgv(['rename', 'Orquestrador'])).toEqual({
      command: 'rename',
      args: { target: '@me', name: 'Orquestrador' }
    });
    expect(parseArgv(['rename', '--target', 'B', '--title', 'Searcher'])).toEqual({
      command: 'rename',
      args: { target: 'B', name: 'Searcher' }
    });
    expect(parseArgv(['rename', '--name', 'Revisor'])).toEqual({
      command: 'rename',
      args: { target: '@me', name: 'Revisor' }
    });
  });

  it('parses interrupt and ask --interrupt', () => {
    expect(parseArgv(['interrupt', '475db1dc'])).toEqual({
      command: 'interrupt',
      args: { target: '475db1dc' }
    });
    expect(parseArgv(['ask', '475db1dc', 'oi', '--interrupt'])).toEqual({
      command: 'ask',
      args: { target: '475db1dc', prompt: 'oi', interrupt: true }
    });
  });

  it('parses ask with flags', () => {
    expect(parseArgv(['ask', 'B', 'hello world', '--wait', '1000', '--json'])).toEqual({
      command: 'ask',
      args: { target: 'B', prompt: 'hello world', wait: 1000, json: true }
    });
  });

  it('parses note create', () => {
    expect(parseArgv(['note', 'create', 'Spec', '--stack', 'Design', '--content', 'texto'])).toEqual({
      command: 'note',
      args: { action: 'create', title: 'Spec', stack: 'Design', content: 'texto' }
    });
  });

  it('parses portal goto', () => {
    expect(parseArgv(['portal', 'goto', 'Docs', 'https://example.com'])).toEqual({
      command: 'portal',
      args: { action: 'goto', target: 'Docs', url: 'https://example.com' }
    });
  });

  it('parses check with lines flag', () => {
    expect(parseArgv(['check', 'B', '--lines', '50'])).toEqual({
      command: 'check',
      args: { target: 'B', lines: 50 }
    });
  });

  it('parses send', () => {
    expect(parseArgv(['send', 'A', 'oi', '--json'])).toEqual({
      command: 'send',
      args: { target: 'A', text: 'oi', json: true }
    });
  });

  it('parses inbox flags', () => {
    expect(parseArgv(['inbox', '--wait', '500', '--lines', '5'])).toEqual({
      command: 'inbox',
      args: { wait: 500, lines: 5 }
    });
  });

  it('parses reply', () => {
    expect(parseArgv(['reply', 'abc', 'oi'])).toEqual({
      command: 'reply',
      args: { id: 'abc', text: 'oi' }
    });
  });

  it('parses page click with index', () => {
    expect(parseArgv(['page', 'click', 'Portal1', '#ok', '--index', '1', '--json'])).toEqual({
      command: 'page',
      args: { action: 'click', target: 'Portal1', selector: '#ok', index: 1, json: true }
    });
  });

  it('parses page snapshot and find with flags', () => {
    expect(parseArgv(['page', 'snapshot', 'Docs', '--selector', 'main', '--max', '100'])).toEqual({
      command: 'page',
      args: { action: 'snapshot', target: 'Docs', selector: 'main', max: 100 }
    });
    expect(parseArgv(['page', 'find', 'Docs', 'preço'])).toEqual({
      command: 'page',
      args: { action: 'find', target: 'Docs', term: 'preço' }
    });
  });

  it('parses page fill and press', () => {
    expect(parseArgv(['page', 'fill', 'Docs', '#busca', 'termo'])).toEqual({
      command: 'page',
      args: { action: 'fill', target: 'Docs', selector: '#busca', text: 'termo' }
    });
    expect(parseArgv(['page', 'press', 'Docs', '#busca', 'Enter'])).toEqual({
      command: 'page',
      args: { action: 'press', target: 'Docs', selector: '#busca', text: 'Enter' }
    });
  });
});

describe('parseArgv obsidian', () => {
  it('parses status and the no-argument default', () => {
    expect(parseArgv(['obsidian', 'status'])).toEqual({
      command: 'obsidian',
      args: { action: 'status' }
    });
    expect(parseArgv(['obsidian'])).toEqual({
      command: 'obsidian',
      args: { action: 'status' }
    });
  });

  it('parses connect with a positional path', () => {
    expect(parseArgv(['obsidian', 'connect', 'C:\\Notas'])).toEqual({
      command: 'obsidian',
      args: { action: 'connect', path: 'C:\\Notas' }
    });
  });

  it('parses create with a title and content flag', () => {
    expect(parseArgv(['obsidian', 'create', 'Relatório', '--content', 'oi']).args)
      .toMatchObject({ action: 'create', title: 'Relatório', content: 'oi' });
    expect(parseArgv(['obsidian', 'create', '--title', 'Spec']).args)
      .toMatchObject({ action: 'create', title: 'Spec' });
  });

  it('parses read, write, open and import targets', () => {
    expect(parseArgv(['obsidian', 'read', 'Notas/Relatório.md']).args)
      .toMatchObject({ action: 'read', target: 'Notas/Relatório.md' });
    expect(parseArgv(['obsidian', 'write', 'Notas/Relatório.md', '--append', 'linha']).args)
      .toMatchObject({ action: 'write', target: 'Notas/Relatório.md', append: 'linha' });
    expect(parseArgv(['obsidian', 'open', 'Notas/Relatório.md']).args)
      .toMatchObject({ action: 'open', target: 'Notas/Relatório.md' });
    expect(parseArgv(['obsidian', 'import']).args).toMatchObject({ action: 'import' });
  });

  it('parses search terms and disconnect', () => {
    expect(parseArgv(['obsidian', 'search', 'plano', 'release']).args)
      .toMatchObject({ action: 'search', query: 'plano release' });
    expect(parseArgv(['obsidian', 'disconnect']).args).toMatchObject({ action: 'disconnect' });
  });
});

describe('no connection', () => {
  beforeEach(() => {
    delete process.env.MAESTRI_PORT;
    delete process.env.MAESTRI_TOKEN;
    delete process.env.MAESTRI_TERMINAL_ID;
    process.env.USERPROFILE = join(tmpdir(), 'no-demaestro-profile');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('errors without env or fallback file', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((code?: number) => {
      throw new Error('exit:' + code);
    });
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    await expect(main(['list'])).rejects.toThrow(/exit:1/);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(errSpy).toHaveBeenCalled();

    exitSpy.mockRestore();
    errSpy.mockRestore();
  });
});

describe('printResult', () => {
  it('prints inbox messages with id, sender and text', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('inbox', {}, [{ id: 'abc123', from: 'web', to: 'self', text: 'oi', ts: 1700000000000 }]);
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).toContain('abc123');
    expect(out).toContain('web');
    expect(out).toContain('oi');
    log.mockRestore();
  });

  it('does not print Invalid Date for a malformed timestamp', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('inbox', {}, [{ id: 'abc', from: 'web', to: 'self', text: 'oi', ts: 'x' }]);
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).not.toContain('Invalid Date');
    log.mockRestore();
  });

  it('prints page results in Portuguese', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('page', {}, {
      portal: { name: 'Docs' },
      action: 'snapshot',
      result: { title: 'Título', text: 'corpo' }
    });
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).toContain('Docs');
    expect(out).toContain('Título');
    expect(out).toContain('corpo');
    log.mockRestore();
  });

  it('prints page list as portals', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('page', { action: 'list' }, [{ id: 'p1', name: 'Docs', url: 'https://example.com' }]);
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).toContain('Docs');
    expect(out).toContain('https://example.com');
    log.mockRestore();
  });

  it('prints obsidian status in Portuguese', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('obsidian', { action: 'status' }, { connected: true, path: 'C:\\Notas', vault: true, noteCount: 3 });
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).toContain('Conectado');
    expect(out).toContain('C:\\Notas');
    log.mockRestore();
  });

  it('prints obsidian notes as path: title lines', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    printResult('obsidian', { action: 'list' }, [{ path: 'Projetos/minha-nota.md', title: 'minha nota', preview: 'x' }]);
    const out = log.mock.calls.map((call) => String(call[0])).join('\n');
    expect(out).toContain('Projetos/minha-nota.md: minha nota');
    log.mockRestore();
  });
});