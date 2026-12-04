# Guia de primeiros passos: como vincular no Demaestro

Este guia é para quem nunca usou o Demaestro. Aqui, **vincular** significa ligar
algo que você já tem — uma pasta de notas, uma conta na nuvem ou um agente de IA —
ao canvas do app. Não é preciso saber programar.

> **Dentro do app:** clique no ícone **?** na barra lateral, use `Ctrl+K` →
> **Guia de primeiros passos** ou abra **Configurações → Ajuda → Abrir guia**.
> O guia dentro do app tem os mesmos passos, sem precisar de internet.

![Canvas do Demaestro](docs/screens/canvas-light.png)

## Antes de começar

1. Baixe o instalador na página de
   [releases](https://github.com/Mateus2411/demaestro/releases) e execute o `.exe`.
2. Abra o Demaestro. Se o Windows mostrar o SmartScreen, clique em
   **Mais informações → Executar assim mesmo** (o instalador ainda não é assinado).
3. Guarde estes dois atalhos:
   - `Ctrl+,` abre as **Configurações**.
   - `Ctrl+K` abre a **Paleta de comandos** (digite o que quer fazer e pressione `Enter`).

> Não confunda as coisas: **vincular uma nota** é ligar um arquivo `.md` do seu
> computador ao canvas. **Conectar dois nós** é desenhar uma corda entre eles.
> **Conectar a nuvem** é entrar com uma conta para sincronizar entre dispositivos.

---

## 1. Vincular notas do Obsidian (o mais usado)

O Demaestro lê e escreve notas Markdown reais do seu computador. Não precisa de
plugin do Obsidian, nem de conta, nem de internet.

1. Pressione `Ctrl+,` e vá até a seção **Obsidian** (use o menu lateral do diálogo).
2. Clique em **Escolher vault…** e selecione a pasta onde estão suas notas.
   Pode ser uma pasta comum com arquivos `.md` — não precisa ter o `.obsidian/`.
3. Confira o status: **Conectado: C:\... · N notas**. Se aparecer
   "Nenhum vault conectado", repita o passo 2.
4. Feche as configurações com **Fechar**.
5. Pressione `Ctrl+K`, digite **Nota no vault** e execute.
6. No editor de três colunas:
   - à esquerda, clique na pasta onde quer salvar;
   - no meio, escreva o título e o conteúdo;
   - confira o **destino completo** (caminho do vault + nome do arquivo);
   - clique em **Criar nota no vault**.
7. Pronto: aparece uma nota no canvas já vinculada ao `.md`. Editar a nota no
   canvas grava no arquivo depois de ~500 ms de pausa. Os botões **Sincronizar
   nota** e **Abrir no Obsidian** ficam na barra de contexto da nota.

![Configurações](docs/screens/settings.png)

Se preferir pelo terminal do próprio Demaestro:

```powershell
omaestri obsidian status
omaestri obsidian connect "C:\Notas"
omaestri obsidian list
omaestri obsidian create "Relatório" --content "texto"
omaestri obsidian open "Relatório.md"
omaestri obsidian disconnect
```

**Problemas comuns**

| Mensagem | O que fazer |
| --- | --- |
| "Nenhum vault selecionado" | `Ctrl+,` → Obsidian → **Escolher vault…** |
| "Nenhum vault conectado" | A pasta escolhida não existe mais; escolha de novo |
| Arquivo não aparece | Use **Explorador da vault** na paleta (`Ctrl+K`) para procurar |
| Quer trazer a versão do disco | Selecione a nota e clique em **Sincronizar nota** |

---

## 2. Ligar dois nós no canvas com uma corda

1. Na barra principal, clique no ícone **Conectar** (ícone de link).
2. Clique no primeiro nó (terminal, nota ou portal).
3. Clique no segundo nó. Uma corda aparece ligando os dois.
4. Pressione `Esc` para sair do modo Conectar.

![Paleta de comandos](docs/screens/palette.png)

---

## 3. Conectar a nuvem (opcional)

A nuvem serve para sincronizar o workspace entre o PC e o celular. **Não existe
servidor oficial**: você precisa subir o seu próprio (o código está em `server/`).
Sem nuvem, o app funciona normalmente — inclusive as notas e os agentes.

### 3.1. Suba o servidor

No computador que vai servir como nuvem:

```powershell
node server/index.mjs
```

Por padrão ele escuta na porta `8787`. Para testar no mesmo computador, a URL é
`http://127.0.0.1:8787`. Em produção, use HTTPS e configure `DEMAESTRO_ORIGIN`
com a origem do cliente (veja `server/README.md`).

### 3.2. Crie uma conta e pegue o token

No mesmo computador, rode (troque o e-mail e a senha):

```powershell
$corpo = @{ email = 'voce@exemplo.com'; password = 'senha123' } | ConvertTo-Json
$resposta = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8787/api/register' -ContentType 'application/json' -Body $corpo
$resposta.token
```

Se a conta já existir, troque `/api/register` por `/api/login`. Copie o token
que aparecer — ele precisa ser colado no desktop.

> No celular (PWA), você pode entrar só com e-mail e senha na tela de **Login**;
> o token fica salvo no aparelho. Para o desktop, use o token copiado acima.

### 3.3. Configure o desktop

1. `Ctrl+,` → seção **Nuvem**.
2. Preencha:
   - **URL da nuvem**: `http://127.0.0.1:8787` (ou a URL HTTPS do seu servidor);
   - **E-mail**: o e-mail da conta;
   - **Token da nuvem**: o token copiado no passo anterior.
3. Clique em **Conectar**. O status muda para **Conectado**.
4. Clique em **Sincronizar agora** para enviar workspace, configurações e
   registro de workspaces.

Depois disso, `Ctrl+K` também oferece **Nuvem: conectar** e
**Nuvem: sincronizar agora**. Para parar, use **Desconectar**.

**Atenção:** para usar terminal/portal pelo celular, o PC com o Demaestro precisa
estar ligado, com o app aberto e conectado à nuvem — o celular é um cliente
remoto, não roda terminal por conta própria.

---

## 4. Vincular um agente a um terminal

1. Instale o CLI do agente que você usa (Claude Code, Codex, Gemini CLI ou
   OpenCode) e confirme que ele está no `PATH` abrindo um terminal comum e
   digitando o nome do comando.
2. No Demaestro, use o botão **Terminal** da barra principal ou
   `Ctrl+K` → **Novo terminal**.
3. Escolha um preset e escreva a instrução. O agente responde dentro daquele
   terminal; você pode renomeá-lo com duplo clique no título, `F2` ou
   `omaestri rename "Terminal" "Orquestrador"`.
4. Para conversar com outro terminal pelo CLI:

```powershell
omaestri list
omaestri ask "Orquestrador" "resuma o que você fez"
omaestri send "Orquestrador" "continue"
```

O painel **Consciência do agente** mostra o que está instalado no PC e o estado
dos terminais.

---

## 5. Conferindo se tudo deu certo

- **Notas:** a nota no canvas abre com o conteúdo do `.md`; editar e salvar
  atualiza o arquivo.
- **Nuvem:** Configurações → Nuvem mostra **Conectado**; **Sincronizar agora**
  não mostra erro.
- **Atualizações:** Configurações → Atualizações → **Verificar**. Sem
  configuração extra, o app consulta o último release público no GitHub e baixa
  o instalador só se o SHA-256 conferir.
- **Ajuda:** use as [Issues](https://github.com/Mateus2411/demaestro/issues)
  para bugs e as [Discussions](https://github.com/Mateus2411/demaestro/discussions)
  para perguntas.

Se você quer contribuir com código, o caminho é o
[CONTRIBUTING.md](CONTRIBUTING.md): fork, branch, `npm run typecheck`,
`npm test` e pull request com commits assinados (`git commit -s`).
