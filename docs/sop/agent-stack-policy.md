# SOP — Stacks latest e documentação oficial

## Objetivo

Todo agente (e subagente) usa **versões latest estáveis** das stacks do GestiaPH e **consulta a documentação oficial** catalogada antes de implementar ou alterar dependências.

## Protocolo (obrigatório)

### 1. Antes de codar contra uma stack

1. Abrir [docs/engineering/stack-catalog.md](../engineering/stack-catalog.md).
2. Ir à **documentação oficial** da stack (link da tabela).
3. Confirmar **versão latest** com o método “Como verificar latest” do catálogo.
4. Se a stack não estiver catalogada: **adicionar linha no catálogo no mesmo PR** que introduz a dependência.

### 2. Ao alterar versões no repositório

- `package.json`, Dockerfiles, `compose.yaml`, workflows: alinhar ao latest verificado, não a memória do modelo.
- Deixar evidência no PR: `Stack X @ vY — doc: <url>#seção`.

### 3. Depois de merge que muda versão

- Atualizar `last_verified` em `stack-catalog.md` quando o pin do repo mudar.

## Integração com OpenKnowledge + Graphify

- Decisões de produto e ADRs: `brain/` (OpenKnowledge).
- Exploração de código: Graphify (`npm run graphify:check`).
- **APIs e comportamento de bibliotecas:** sempre doc oficial do catálogo.

## Critérios de aceite

- [ ] Catálogo consultado e citado (ou estendido) no PR
- [ ] Nenhuma dependência nova sem entrada no catálogo
- [ ] Versões no diff compatíveis com latest verificado na data do PR