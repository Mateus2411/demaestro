import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Icon } from './Icons'

interface GuideDialogProps {
  open: boolean
  onClose(): void
  onOpenSettings?(): void
}

type SectionId = 'start' | 'notes' | 'cloud' | 'agents' | 'updates'

const SECTIONS: Array<{ id: SectionId; label: string; hint: string }> = [
  { id: 'start', label: 'Comece por aqui', hint: 'O que é vincular' },
  { id: 'notes', label: 'Notas do Obsidian', hint: 'Ligar uma pasta .md' },
  { id: 'cloud', label: 'Conectar a nuvem', hint: 'Sincronizar com o celular' },
  { id: 'agents', label: 'Agentes e terminais', hint: 'Usar IA no canvas' },
  { id: 'updates', label: 'Atualizações', hint: 'Manter o app em dia' }
]

const TUTORIAL_URL = 'https://github.com/Mateus2411/demaestro/blob/master/TUTORIAL.md'

function Shortcut({ children }: { children: ReactNode }) {
  return <kbd className="guide-kbd">{children}</kbd>
}

function Callout({ children, warn = false }: { children: ReactNode; warn?: boolean }) {
  return <div className={`guide-callout${warn ? ' warn' : ''}`} role="note">{children}</div>
}

function Command({ children }: { children: string }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(children)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="guide-code">
      <code>{children}</code>
      <button type="button" className="btn-secondary" onClick={() => { void copy() }}>
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  )
}

export function GuideDialog({ open, onClose, onOpenSettings }: GuideDialogProps) {
  const [section, setSection] = useState<SectionId>('start')
  const closeRef = useRef(onClose)
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    setSection('start')
    closeButtonRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      closeRef.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open) return null

  function openSettings() {
    if (onOpenSettings) {
      onOpenSettings()
      return
    }
    closeRef.current()
    window.dispatchEvent(new Event('demaestro:open-settings'))
  }

  function renderStart() {
    return (
      <>
        <p className="guide-eyebrow">Primeiros passos</p>
        <h3>Vincular é ligar o que você já tem ao canvas.</h3>
        <p className="guide-lead">
          Você pode vincular suas notas, uma conta na nuvem e os agentes de IA que já usa no
          computador. Não precisa saber programar e não precisa fazer tudo de uma vez.
        </p>

        <div className="guide-choices">
          <button type="button" className="guide-choice" onClick={() => setSection('notes')}>
            <span className="guide-choice-badge">1</span>
            <strong>Tenho notas no Obsidian</strong>
            <span>Ligue uma pasta de arquivos <code>.md</code> e edite tudo pelo canvas.</span>
          </button>
          <button type="button" className="guide-choice" onClick={() => setSection('cloud')}>
            <span className="guide-choice-badge">2</span>
            <strong>Quero usar no celular</strong>
            <span>Conecte uma nuvem para sincronizar o workspace entre os aparelhos.</span>
          </button>
          <button type="button" className="guide-choice" onClick={() => setSection('agents')}>
            <span className="guide-choice-badge">3</span>
            <strong>Quero usar agentes de IA</strong>
            <span>Abra terminais e converse com Claude Code, Codex, Gemini CLI ou OpenCode.</span>
          </button>
        </div>

        <h4 className="guide-subtitle-title">Dois atalhos que resolvem quase tudo</h4>
        <div className="guide-shortcuts">
          <span><Shortcut>Ctrl + ,</Shortcut> abre as Configurações</span>
          <span><Shortcut>Ctrl + P</Shortcut> abre a Paleta de comandos</span>
        </div>

        <Callout warn>
          <span>
            <strong>Não confunda:</strong> vincular uma nota é ligar um arquivo do seu computador.
            Conectar dois nós é desenhar uma corda entre eles. Conectar a nuvem é entrar em uma
            conta para sincronizar.
          </span>
        </Callout>
      </>
    )
  }

  function renderNotes() {
    return (
      <>
        <p className="guide-eyebrow">Notas do Obsidian</p>
        <h3>Ligue uma pasta de notas em 4 passos</h3>
        <p className="guide-lead">
          O Demaestro lê e grava arquivos Markdown de verdade. Funciona sem plugin, sem conta e
          sem internet.
        </p>

        <ol className="guide-steps">
          <li>Abra as <strong>Configurações</strong> e procure a seção <strong>Obsidian</strong>.</li>
          <li>Clique em <strong>Escolher vault…</strong> e selecione a pasta onde ficam suas notas.</li>
          <li>Confira se aparece <strong>Conectado</strong> com o caminho da pasta e a quantidade de notas.</li>
          <li>Pressione <Shortcut>Ctrl + P</Shortcut>, escolha <strong>Nota no vault</strong> e crie sua primeira nota.</li>
        </ol>

        <Callout>
          <span>
            Pode ser uma pasta comum com arquivos <code>.md</code>. Você também pode usar os botões
            <strong> Sincronizar nota</strong> e <strong>Abrir no Obsidian</strong> na barra da nota.
          </span>
        </Callout>

        <Callout warn>
          <span>
            Se aparecer <strong>Nenhum vault conectado</strong>, a pasta pode ter sido movida.
            Volte em Configurações → Obsidian e escolha de novo.
          </span>
        </Callout>

        <div className="guide-actions">
          <button type="button" className="btn-primary" onClick={openSettings}>Abrir Configurações</button>
          <a className="guide-link" href={TUTORIAL_URL} target="_blank" rel="noreferrer">Ver tutorial com imagens</a>
        </div>
      </>
    )
  }

  function renderCloud() {
    return (
      <>
        <p className="guide-eyebrow">Nuvem opcional</p>
        <h3>Use o mesmo workspace no PC e no celular</h3>
        <p className="guide-lead">
          Não existe servidor oficial do Demaestro. Para sincronizar, você usa o servidor que
          você ou sua equipe colocou no ar. Sem nuvem, o app continua funcionando normalmente.
        </p>

        <ol className="guide-steps">
          <li>Tenha em mãos a <strong>URL da nuvem</strong> e o <strong>token</strong> da sua conta. Quem administra o servidor fornece esses dados.</li>
          <li>Abra as Configurações, seção <strong>Nuvem</strong>.</li>
          <li>Preencha a URL, o e-mail e o token. O token funciona como uma senha.</li>
          <li>Clique em <strong>Conectar</strong>. O status deve mudar para <strong>Conectado</strong>.</li>
          <li>Clique em <strong>Sincronizar agora</strong> para enviar o workspace.</li>
        </ol>

        <Callout warn>
          <span>
            <strong>Nunca mostre o token em prints ou mensagens.</strong> Se você ainda não tem um
            servidor, pule esta parte: ela é opcional.
          </span>
        </Callout>

        <Callout>
          <span>
            No celular, o terminal e os portais são controlados pelo PC. O computador precisa estar
            ligado, com o Demaestro aberto e conectado à nuvem.
          </span>
        </Callout>

        <div className="guide-actions">
          <button type="button" className="btn-primary" onClick={openSettings}>Abrir Configurações</button>
          <a className="guide-link" href={TUTORIAL_URL} target="_blank" rel="noreferrer">Como subir o servidor</a>
        </div>
      </>
    )
  }

  function renderAgents() {
    return (
      <>
        <p className="guide-eyebrow">Agentes e terminais</p>
        <h3>Coloque um agente de IA dentro de um terminal</h3>
        <p className="guide-lead">
          O agente roda no seu computador. O Demaestro organiza os terminais no canvas e permite
          que eles conversem entre si pelo comando <code>omaestri</code>.
        </p>

        <ol className="guide-steps">
          <li>Instale o CLI do agente que você usa: <strong>Claude Code</strong>, <strong>Codex</strong>, <strong>Gemini CLI</strong> ou <strong>OpenCode</strong>.</li>
          <li>Abra um terminal comum e digite o nome do comando para confirmar que ele funciona.</li>
          <li>No Demaestro, use o botão <strong>Terminal</strong> ou <Shortcut>Ctrl + P</Shortcut> → <strong>Novo terminal</strong>.</li>
          <li>Escolha um preset e escreva a instrução para o agente no terminal.</li>
          <li>Renomeie com duplo clique no título, com <Shortcut>F2</Shortcut> ou pelo comando abaixo.</li>
        </ol>

        <Command>omaestri rename "Terminal" "Orquestrador"</Command>

        <Callout>
          <span>
            Para pedir uma resposta a outro terminal, use <code>omaestri ask "Nome" "sua pergunta"</code>.
            O painel <strong>Consciência do agente</strong> mostra o que está instalado no PC.
          </span>
        </Callout>

        <div className="guide-actions">
          <button type="button" className="btn-primary" onClick={openSettings}>Abrir Configurações</button>
          <a className="guide-link" href={TUTORIAL_URL} target="_blank" rel="noreferrer">Ver tutorial com imagens</a>
        </div>
      </>
    )
  }

  function renderUpdates() {
    return (
      <>
        <p className="guide-eyebrow">Atualizações</p>
        <h3>Mantenha o Demaestro em dia</h3>
        <p className="guide-lead">
          Por padrão, o app consulta o último release público no GitHub. Você não precisa criar
          conta nem configurar nada.
        </p>

        <ol className="guide-steps">
          <li>Abra as Configurações e procure a seção <strong>Atualizações</strong>.</li>
          <li>Deixe a <strong>URL de atualização</strong> em branco para usar o release do GitHub.</li>
          <li>Clique em <strong>Verificar</strong>. Se houver versão nova, clique em <strong>Baixar</strong>.</li>
          <li>Quando o botão <strong>Instalar</strong> ficar disponível, clique nele. O app fecha e abre de novo atualizado.</li>
        </ol>

        <Callout>
          <span>
            Com <strong>Verificar automaticamente</strong> ligado, a checagem acontece a cada
            30 minutos. O download e a instalação continuam sendo sua escolha.
          </span>
        </Callout>

        <Callout warn>
          <span>
            O instalador ainda não é assinado. Se o Windows mostrar o SmartScreen, clique em
            <strong> Mais informações → Executar assim mesmo</strong>.
          </span>
        </Callout>

        <div className="guide-actions">
          <button type="button" className="btn-primary" onClick={openSettings}>Abrir Configurações</button>
          <a className="guide-link" href="https://github.com/Mateus2411/demaestro/releases" target="_blank" rel="noreferrer">Ver releases no GitHub</a>
        </div>
      </>
    )
  }

  function renderSection() {
    if (section === 'notes') return renderNotes()
    if (section === 'cloud') return renderCloud()
    if (section === 'agents') return renderAgents()
    if (section === 'updates') return renderUpdates()
    return renderStart()
  }

  return (
    <div className="dialog-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="guide-dialog dialog" role="dialog" aria-modal="true" aria-label="Guia de primeiros passos">
        <header className="guide-header">
          <div>
            <p className="guide-eyebrow">Ajuda dentro do app</p>
            <h2 className="dialog-title">Guia de primeiros passos</h2>
            <p className="guide-subtitle">
              Aprenda a vincular notas, nuvem e agentes com uma linguagem simples.
            </p>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            className="dialog-icon-button"
            onClick={onClose}
            aria-label="Fechar guia"
          >
            <Icon name="close" />
          </button>
        </header>

        <div className="guide-body">
          <nav className="guide-nav" aria-label="Temas do guia">
            {SECTIONS.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`guide-nav-item${section === item.id ? ' active' : ''}`}
                aria-current={section === item.id ? 'page' : undefined}
                onClick={() => setSection(item.id)}
              >
                <span className="guide-nav-index">{index + 1}</span>
                <span className="guide-nav-copy">
                  <strong>{item.label}</strong>
                  <small>{item.hint}</small>
                </span>
              </button>
            ))}
          </nav>

          <div className="guide-content">
            {renderSection()}
          </div>
        </div>

        <footer className="guide-footer">
          <span className="guide-footer-note">Dica: você pode reabrir este guia pelo ícone ? na barra lateral.</span>
          <div className="guide-footer-actions">
            <a className="guide-link" href={TUTORIAL_URL} target="_blank" rel="noreferrer">Tutorial completo</a>
            <button type="button" className="btn-primary" onClick={onClose}>Fechar</button>
          </div>
        </footer>
      </section>
    </div>
  )
}

export default GuideDialog
