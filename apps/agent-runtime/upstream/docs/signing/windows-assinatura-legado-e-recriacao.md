# Assinatura de código do Windows: configuração legada e como recriar

Este documento registra como a assinatura do instalador Windows e a verificação de atualização
funcionavam antes da remoção, e o que é preciso para configurar uma assinatura nova no GestiaPH.

Os valores exatos do original (nomes de conta, editora, IDs de tenant e de assinatura) não são
repetidos aqui. Eles pertencem à editora anterior do código herdado. Para consultá-los, use o commit de
origem:

```bash
git show 9282027:electron-builder.windows-signing.yml
git show 9282027:src/main/windows-update-signature.ts
git show 9282027:scripts/verify-windows-package.ts
git show 9282027:.github/workflows/release.yml     # job `windows-signing`, linhas 199-266
git show 9282027:docs/RELEASING.md                 # seção `## Windows signing`, linhas 136-165
```

Commit de origem: `9282027` (`release: prepare v0.87.0 (#26477)`), tag `v0.87.0` do upstream
`nightly-labs/openbot`.

## 1. O que existia

Assinatura do Windows com **Azure Artifact Signing** (antigo Trusted Signing), sem segredo:

- A conta de assinatura, o perfil de certificado e o endpoint estavam em
  `electron-builder.windows-signing.yml`, em `win.azureSignOptions`.
- O job `windows` (em tag) entrava no ambiente de GitHub `release`. A federação OIDC do Azure aceitava
  só esse ambiente. Um dry run não tinha ambiente e não podia assinar.
- O job `windows` fazia login com `azure/login`, guardava um token do serviço de assinatura com
  `az account get-access-token --resource https://codesigning.azure.net` e rodava
  `bun run dist:win --config electron-builder.windows-signing.yml`. Depois do build, rodava
  `az account clear`, então os passos seguintes não tinham sessão Azure.
- O electron-builder assinava o executável principal, cada `.exe` de `extraResources` (runtime de
  desktop remoto e driver de Computer Use) e o instalador NSIS com o desinstalador. Não assinava
  `.node` nem `.dll` do runtime de voz, porque a configuração não definia `win.signExts`.
- O modo `workflow_dispatch` com `mode: windows-signing` (job `windows-signing`) testava o login e a
  assinatura de um executável descartável, uma vez na hora e outra 20 minutos depois, para cobrir o
  cache do token.

## 2. Inventário do que foi removido

| Arquivo (upstream `9282027`) | Função | Destino no fork |
|---|---|---|
| `electron-builder.windows-signing.yml` | Overlay do electron-builder com `win.azureSignOptions` e `forceCodeSigning` | Removido |
| `src/main/windows-update-signature.ts` | Verificação de assinatura do instalador antes da atualização (substitui a do electron-updater) | Removido |
| `src/main/update-service.ts` | Import e hook `NsisUpdater.verifyUpdateCodeSignature` | Removido |
| `scripts/verify-windows-package.ts` | Ramo `--require-signature`, que exigia `Valid` e o `publisherName` de `app-update.yml` | Ramo removido; o pacote exige `NotSigned` |
| `.github/workflows/release.yml` | Job `windows-signing`, passos de login Azure no job `windows`, env `WINDOWS_SIGNED` | Removidos |
| `docs/RELEASING.md` | Seção `## Windows signing` e comandos do modo `windows-signing` | Removidos |

Não foi removido:

- `patches/app-builder-lib@26.18.0.patch` (correção do `FIND_PROCESS` do NSIS). Não tem relação com
  assinatura e continua necessário; ver seção 6.
- Assinatura Apple Developer ID (`CSC_*`, `scripts/host-signing-keychain.sh`,
  `scripts/release-preflight.ts`, notarização). Fora do escopo desta remoção.
- Azure como provedor de modelo (`src/backend/agent/codex-model-source.ts`,
  `src/backend/opencode-config.ts`, `src/backend/pi-custom-endpoints.ts`,
  `scripts/opencode-azure-responses-e2e.ts`). Não tem relação com assinatura.

## 3. Configuração do electron-builder (legado)

Forma do arquivo removido. O original está em `9282027`; os valores são substituídos por placeholders:

```yaml
extends: ./electron-builder.yml
forceCodeSigning: true
win:
  azureSignOptions:
    publisherName: <EDITORA_LEGADA_CN>          # CN exato do certificado
    endpoint: https://eus.codesigning.azure.net/
    codeSigningAccountName: <CONTA_LEGADA>
    certificateProfileName: <PERFIL_LEGADO>
```

- `publisherName` vira o `publisherName` de `app-update.yml`, gravado pelo electron-builder no
  artefato de atualização. Ver seção 5.
- `endpoint` depende da região da conta (`eus` = East US).

## 4. Passos do job `windows` (legado)

Ordem original, em tag (`github.event_name == 'push'`):

1. `actions/checkout` com `persist-credentials: false`.
2. `./.github/actions/setup-bun`.
3. `azure/login` com `client-id`, `tenant-id` e `subscription-id` (IDs da federação OIDC).
4. Cache do token: `az account get-access-token --resource https://codesigning.azure.net --output none`.
5. `bun run dist:win --config electron-builder.windows-signing.yml`.
6. `az account clear` (sempre, `if: always()`).
7. Verificação do pacote: `bun run verify:package:win --require-signature`.
8. Checagem do instalador: `Get-AuthenticodeSignature` com status `Valid` e o mesmo signatário.

Modo manual `windows-signing` (job separado, `environment: release`, `permissions: id-token: write`):

- Carrega `azureSignOptions` com `bun -e` lendo o overlay YAML.
- Instala o módulo PowerShell `TrustedSigning` (`>= 0.5.0`, PSGallery).
- Compila um executável C# mínimo com `csc.exe` do .NET Framework 4.0, que não é enviado a lugar nenhum.
- Chama `Invoke-TrustedSigning` com `-FileDigest SHA256`, `-TimestampRfc3161` e `-TimestampDigest SHA256`.
- Assina de novo depois de 1200 segundos (20 minutos), para cobrir o intervalo entre login e assinatura
  de um build real.
- Confirma `Status -eq Valid` e que o `Subject` começa com `CN=<publisherName>,`.
- `az account clear` ao final.

Foi essa checagem que deu o nome ao modo `windows-signing` e ao tag `v0.0.0-windows-signing-test`
usado no dry run.

## 5. Verificação de pacote e de atualização

### 5.1 `scripts/verify-windows-package.ts`

- Com `--require-signature`: lê `app-update.yml`, exige exatamente um `publisherName`, e verifica que
  `sunshine.exe`, `web-server.exe`, `streamer.exe` e `cua-driver.exe` estão com status `Valid` e com
  `Subject` começando por `CN=<publisherName>,`.
- Sem a flag: todos os executáveis próprios devem estar `NotSigned`.
- O `verifyAuthenticode` usa `Get-AuthenticodeSignature` via PowerShell e lê `Status` e
  `SignerCertificate.Subject`.

### 5.2 Verificação de atualização (`src/main/windows-update-signature.ts`)

Motivo da existência: o `electron-updater` 6.8.11 executava um `powershell.exe` solto do PATH e lia a
saída completa do `Get-AuthenticodeSignature | ConvertTo-Json`. Com o PowerShell 7 no PATH, a saída
tinha aviso de profundidade e o JSON falhava: todas as atualizações quebravam (#10966).

O substituto:

- Executa o Windows PowerShell 5.1 pelo caminho absoluto `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`.
  Sem shell. O nome do arquivo entra por variável de ambiente (`OPENBOT_UPDATE_SIGNATURE_FILE`).
  O processo segue o electron-builder 7.0 (`authenticodeSignature.ts`).
- Envia o script com `-EncodedCommand` (UTF-16LE em base64), com `-NoProfile -NonInteractive`.
- Remove `PSModulePath` do ambiente e importa `Microsoft.PowerShell.Security` e
  `Microsoft.PowerShell.Utility` de `$PSHOME`. Assim funciona em Constrained Language Mode.
- O script imprime só três campos: `Status` (inteiro, `Valid` = 0), `Path` e `Subject`. Texto não ASCII
  vira `\uXXXX`.
- Compara `Path` com o arquivo baixado (letra de unidade normalizada).
- Tempo limite de 60 segundos. Qualquer falha recusa a atualização.
- Compara o `Subject` com `publisherName` pelo algoritmo do electron-updater 6.8.11: nomes que são DN
  exigem que cada atributo seja igual; outros nomes são comparados com o `CN`. O parser `parseDn` segue
  o `rfc2253Parser.ts` do builder-util-runtime.

O hook estava em `loadElectronUpdater()` (`src/main/update-service.ts`):

```ts
if (NsisUpdater && adapter instanceof NsisUpdater) {
  adapter.verifyUpdateCodeSignature = (publisherNames, file) =>
    Effect.runPromise(verifyWindowsUpdateSignature(publisherNames, file));
}
```

Sem o hook, o electron-updater usa a própria verificação, que tem o problema descrito acima.

## 6. Patch do NSIS (`app-builder-lib@26.18.0`)

Esse patch continua. Ele não tem relação com assinatura:

- O arquivo `patches/app-builder-lib@26.18.0.patch` troca a checagem de processos em execução do NSIS
  (`FIND_PROCESS`) para `@(...)`. Sem isso, o Windows PowerShell 5.1 não encontra um processo restante,
  o instalador não o encerra e a atualização falha com "Failed to uninstall old application files"
  ([electron-builder#10454](https://github.com/electron-userland/electron-builder/issues/10454)).
- Ao atualizar o electron-builder, manter o patch até a nova versão trazer a correção. Depois, remover.

Relacionado ao instalador (também mantido): `openBotStartRestoredApp` em `build/installer.nsh` inicia de
novo a cópia anterior quando o desinstalador falha durante uma atualização. A pasta vem do valor
`InstallLocation` do registro, porque `$installationDir` ainda não existe nesse ponto do template.

## 7. Efeito da assinatura sobre a atualização

- Um build assinado grava `publisherName` em `app-update.yml`. Uma instalação assinada só aceita
  atualização cujo instalador tem o mesmo CN.
- Uma instalação sem assinatura não tem `publisherName` e aceita a primeira atualização assinada.
- Troca do nome legal ou da validação de identidade: antes, publicar uma versão que liste os dois
  nomes em `publisherName`. Sem isso, toda instalação assinada para de atualizar.
- O SmartScreen pode avisar mesmo com assinatura até o certificado novo ganhar reputação de download.

## 8. Como recriar a assinatura (checklist)

Antes de cada passo, consultar a documentação oficial do provedor escolhido e usar a versão latest
estável (AGENTS.md, `docs/engineering/stack-catalog.md`). Não reutilizar os valores de 3.

1. **Escolher o provedor de certificado.** Opções comuns: Azure Artifact Signing (conta Azure, validação
   de identidade e certificado de confiança pública emitido diariamente), certificado OV/EV em HSM ou
   token, ou um serviço de assinatura gerenciada. Registrar a escolha em ADR antes de implementar.
2. **Validar a identidade legal.** O CN do certificado é o `publisherName`. Ele precisa ser o nome
   legal da empresa, igual ao do certificado. Alterar depois quebra atualizações (seção 7).
3. **Criar a conta e o perfil de certificado** no provedor escolhido, com a região definida. Anotar o
   endpoint e os nomes da conta e do perfil.
4. **Criar a credencial de federação OIDC** para o GitHub Actions, restrita ao ambiente `release`
   (ou o nome novo do ambiente). Usar o formato de subject imutável do GitHub
   (`repo:<owner>@<owner-id>/<repo>@<repo-id>:environment:release`). Dar ao principal só o papel de
   assinante, no perfil de certificado.
5. **Configurar o ambiente `release` no GitHub** com as variáveis de cliente, tenant e assinatura, que
   não são segredos. Não colocar chaves de assinatura no repositório.
6. **Criar o overlay do electron-builder** (`electron-builder.<nome>.yml`) com `extends`,
   `forceCodeSigning: true` e as opções do provedor (equivalente a `win.azureSignOptions`). Conferir na
   documentação do electron-builder a versão instalada.
7. **Recriar o job `windows`** com login OIDC, cache de token (se o provedor usar token), build com o
   overlay, logout e verificação de pacote com `--require-signature`.
8. **Recriar o modo de teste manual** que assina um executável descartável agora e depois do intervalo
   de um build real. Rodar esse modo antes de cada tag que mudar a configuração de assinatura.
9. **Restaurar a verificação de atualização.** Se o `electron-updater` padrão funcionar com a versão
   instalada e a saída do PowerShell estiver limpa, não é preciso substituto. Se houver o problema
   #10966, restaurar o substituto a partir de `9282027`.
10. **Definir `publisherName`** para a instalação de teste e confirmar que uma atualização de versão
    não assinada para assinada funciona antes de publicar para usuários.
11. **Documentar** em `docs/RELEASING.md` o nome do provedor, o ambiente, os nomes das variáveis e o
    procedimento de teste. Não registrar valores secretos.

## 9. Apple (fora desta remoção)

Não foi alterado. Para referência: o build macOS assina com Developer ID Application (`CSC_*`), notariza
e grampeia (`scripts/host-signing-keychain.sh`, `scripts/release-preflight.ts`, seção do macOS em
`docs/RELEASING.md`). Nenhuma parte desse fluxo depende da configuração de Azure removida.
