# Demaestro — contrato de integração entre issues

Todos os agentes usam exatamente estes nomes, assinaturas e canais. NÃO editar arquivos de outros agentes.

## Tipos compartilhados (já existem, não editar)
src/shared/types.ts — Workspace, CanvasNode (terminal|note|portal), TerminalNode, NoteNode, PortalNode, Frame, Connection, Viewport, CliRequest, CliResponse, ListResult, PRESETS, PresetId, constantes de tamanho.
src/shared/workspace.ts — createEmptyWorkspace(name?), migrateWorkspace(raw).

## Store (issue 2)
src/renderer/src/store.ts exporta:
export interface StoreState { workspace: Workspace; selectedId: string|null; connectFrom: string|null; setWorkspace(ws:Workspace):void; addNode(node:CanvasNode):void; updateNode(id:string,patch:Partial<CanvasNode>):void; removeNode(id:string):void; addConnection(from:string,to:string):void; removeConnection(id:string):void; setViewport(v:Viewport):void; select(id:string|null):void; setConnectFrom(id:string|null):void }
export const useWorkspace: StoreState hook do zustand, com getState() e subscribe().

## API do renderer (já escrita — não editar)
src/renderer/src/api.ts exporta api com:
loadWorkspace(): Promise<Workspace>
saveWorkspace(ws:Workspace): Promise<void>
ptyCreate(o:{id:string;preset:PresetId;cwd:string|null;cols:number;rows:number}): Promise<void>
ptyWrite(id:string,data:string): Promise<void>
ptyResize(id:string,cols:number,rows:number): Promise<void>
ptyKill(id:string): Promise<void>
onPtyData(cb:(e:{id:string;data:string})=>void): ()=>void
onPtyStatus(cb:(e:{id:string;status:TerminalStatus})=>void): ()=>void
onCliRequest(cb:(e:{requestId:string;action:string;payload:any})=>void): void
sendCliResponse(e:{requestId:string;ok:boolean;data?:any;error?:string}): void

## Canais IPC
invoke: workspace:load, workspace:save, pty:create, pty:write, pty:resize, pty:kill
main -> renderer: pty:data {id,data}, pty:status {id,status}, cli:request {requestId,action,payload}
renderer -> main: cli:response {requestId,ok,data?,error?}

## App (já escrito — não editar)
src/renderer/src/App.tsx importa Canvas de ./canvas/Canvas, Toolbar de ./canvas/Toolbar, Minimap de ./canvas/Minimap (todos sem props). Canvas usa nodeComponent(type) de ./canvas/nodeRegistry.

## Registry de nós (issue 3)
src/renderer/src/canvas/nodeRegistry.ts exporta:
export function nodeComponent(type:NodeType): React.ComponentType<{node:CanvasNode}>
terminal -> TerminalNode, note -> NoteNode, portal -> PortalNode.

## PTY (issue 4)
src/main/pty.ts exporta class PtyManager:
create(o:{id:string;preset:PresetId;cwd:string|null;cols:number;rows:number;env:Record<string,string>}): void
write(id:string,data:string): void
resize(id:string,cols:number,rows:number): void
kill(id:string): void
tail(id:string,lines?:number): string
mark(id:string): number
since(id:string,mark:number): string
waitForIdle(id:string,quietMs?:number,timeoutMs?:number): Promise<string>
list(): {id:string;status:TerminalStatus}[]
Emite eventos data {id,data} e status {id,status}.

## Cordas (issue 5)
src/renderer/src/canvas/rope.ts exporta:
createRope(from:{x,y}, to:{x,y}, segments?:number): Rope
stepRope(rope:Rope, dt:number): void
ropePath(rope:Rope): string
src/renderer/src/canvas/Connections.tsx sem props, lê store.

## Servidor e bridge (issue 6)
src/main/server.ts: startServer(token:string, handle:(r:CliRequest)=>Promise<CliResponse>): Promise<{port:number;close():void}>
src/main/cliBridge.ts: class CliBridge com handle(req:CliRequest): Promise<CliResponse>; construtor (pty:PtyManager, askRenderer:(action:string,payload:any)=>Promise<any>, appVersion:string)
src/main/buffers.ts: stripAnsi(s:string): string, tailLines(s:string,n:number): string

## CLI (issue 7)
cli/omaestri.mjs exporta parseArgv(argv:string[]): {command:string;args:Record<string,unknown>} e executa main() só quando chamado diretamente. cli/omaestri.cmd é o shim.

## Notas (issue 8)
src/renderer/src/canvas/NoteNode.tsx exporta NoteNode.
src/renderer/src/cliHandlers/notes.ts exporta handleNote(action:string,payload:any,ctx:HandlerCtx): Promise<any>, HandlerCtx = { store:StoreState; sourceTerminalId:string }.

## Portais (issue 9)
src/renderer/src/canvas/PortalNode.tsx exporta PortalNode.
src/renderer/src/canvas/portalRegistry.ts exporta portals com register(id,api), unregister(id), get(id).
src/renderer/src/cliHandlers/portals.ts exporta handlePortal(action:string,payload:any,ctx:HandlerCtx): Promise<any>.

## Regras globais
Windows x64, Electron + React + TypeScript. Sem nodeIntegration; só contextBridge. HTTP só em 127.0.0.1. Licença GPL-3.0-or-later; sem código/assets do Maestri proprietário.
NÃO editar: src/shared/types.ts, src/shared/workspace.ts, src/renderer/src/api.ts, src/renderer/src/App.tsx, package.json, electron.vite.config.ts, tsconfig*.json, src/main/index.ts, src/preload/index.ts, src/renderer/index.html, src/renderer/src/main.tsx, src/renderer/src/styles.css, INTEGRATION.md.
Usar inline styles ou CSS próprios; nunca editar styles.css.
