# Assinatura digital do Demaestro (Windows)

## Por que o Windows avisa "Editor desconhecido"

O SmartScreen do Microsoft Defender confia em arquivos assinados com um certificado de **Code Signing emitido por uma autoridade certificadora (CA)** e com histórico de reputação. Um certificado **autoassinado** não estabelece confiança: o Windows continua avisando e pode até tratá-lo como suspeito.

**Não é possível criar aqui uma chave confiável pelo Windows.** Isso exige comprar um certificado OV/EV de uma CA (DigiCert, Sectigo, GlobalSign etc.), validar a identidade do publisher e — no caso de EV — usar token de hardware.

## Como assinar

1. Compre um certificado **OV** (mais barato, reputação crescente) ou **EV** (reputação imediata no SmartScreen).
2. Exporte o certificado como `.pfx` com senha.
3. Configure as variáveis de ambiente antes do build:

```powershell
$env:CSC_LINK = "C:\caminho\certificado.pfx"
$env:CSC_KEY_PASSWORD = "senha-do-certificado"
npm run build
```

O `electron-builder.yml` já referencia `${CSC_LINK}` e `${CSC_KEY_PASSWORD}`. Sem essas variáveis, o build continua funcionando, apenas sem assinatura.

## Certificado autoassinado (somente teste local)

O script `scripts/make-self-signed-cert.mjs` gera um `.pfx` autoassinado para validar o pipeline de build. **Não use para distribuir**: o Windows não confia nele.

## Reduzindo falsos positivos

Mesmo assinado, um executável novo pode ser sinalizado até ganhar reputação. Envie o arquivo para:

- **Microsoft Defender SmartScreen Submission**: `https://submission.microsoft.com/`
- **Microsoft Virus Submission**: `https://www.microsoft.com/en-us/wdsi/filesubmission`

Inclua o instalador assinado e uma descrição curta do produto. O processo depende de conta Microsoft e não pode ser feito automaticamente daqui.

## Observação

O instalador gerado localmente não é assinado. O aviso "Mais informações → Executar assim mesmo" é esperado até que um certificado válido seja usado e a reputação seja estabelecida.
