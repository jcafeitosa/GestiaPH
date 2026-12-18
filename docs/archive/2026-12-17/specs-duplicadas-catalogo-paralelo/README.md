# Specs duplicadas — catálogo paralelo (arquivamento 2026-12-17)

> **Procedência e motivo do arquivamento.** Nada aqui foi apagado: os arquivos saíram do caminho de
> leitura de `docs/specs/modulos/` porque **colidiam com a spec real do mesmo ID de módulo** e
> insistiam em estado falso (`auditado` · `completude: 100`) sem lastro no código.

## Origem

1. Commit `c188989a4` (2026-12-17 11:18, *"feat: add Mercosur Spanish-speaking country packs…"*)
   criou 18 arquivos aqui listados **e apagou as specs reais** `M21-seguridad-conjunto.md` e
   `M78-gestion-ambiental.md` (restauradas de `c188989a4^` no mesmo dia).
2. Uma sessão concorrente de outro agente (11:20–12:51) acrescentou mais arquivos com typo no nome
   (`M48-ocr-faturas`, `M45-tesoreria-conceio`, `M78-gestao-ambiental`, `M63-operações-…`) e removeu
   frontmatter de dezenas de specs.

## Critério de arquivamento

Um arquivo foi arquivado quando **o índice único de módulos**
([../../modulos/README.md](../../../modulos/README.md)) referencia outro nome para o mesmo
ID de módulo. O índice está intacto desde `c188989a4` (0 alterações no commit) e é a fonte de
verdade de qual spec é a vigente.

Exemplo: `M37-eventos-dominio.md` dizia `M37 · auditado · 100`; o índice aponta
`M37-observabilidad.md` como a spec vigente de M37 (Observabilidad). O arquivo espúrio cobria o
escopo de outro módulo (M73, Eventos de domínio) sob um ID alheio.

## Conteúdo aproveitável

Várias specs daqui contêm requisitos `M<n>-R<nnn>` redigidos de forma plausível, mas **sem evidência
`path:line` no repositório** e **sem teste** correspondente. Antes de promover qualquer requisito da
qui para a spec vigente:

1. Conferir se o requisito não conflita com o escopo da spec real (fronteira de módulo).
2. Buscar evidência real no código (`path:line`) e teste `T-<n>` executável.
3. Registrar a promoção como `D-<n>`/ADR e citar a issue `GPH-<n>` no PR.

Nenhum requisito daqui foi promovido ainda.

## Arquivos

| Arquivo | ID declarado | Estado que alegava | Spec vigente do ID |
|---|---|---|---|
| M21-asambleas.md | M21 | auditado · 100 | M21-seguridad-conjunto.md |
| M37-eventos-dominio.md | M37 | auditado · 100 | M37-observabilidad.md |
| M38-gestao-ambiental.md | M38 | auditado · 100 | M38-google-workspace.md |
| M39-asistente-ia.md | M39 | auditado · 100 | M39-asistencia.md |
| M45-tesoreria-conceio.md | M45 | auditado · 100 | M45-tesoreria-consejo.md |
| M46-seguros.md | M46 | auditado · 100 | M46-secretaria-asamblea.md |
| M47-cobranca-multas.md | M47 | auditado · 100 | M47-erp-siigo-helisa.md |
| M48-ocr-faturas.md | M48 | auditado · 100 | M48-ocr-facturas.md |
| M63-operações-plataforma-l0.md | M63 | auditado · 100 | M63-operaciones-plataforma-l0.md |
| M78-gestao-ambiental.md | M78 | auditado · 100 | M78-gestion-ambiental.md |
| M41-directorio-administradoras.md | **M41 — ID proibido** | auditado · 100 | não existe (M41 nunca é reusado) |
| M5-mudancas.md | M5 | auditado · 100 | M5-pqrs.md |
| M6-observabilidade.md | M6 | dominio · 50 | M6-comunicaciones.md |
| M7-guardas.md | M7 | auditado · 100 | M7-reservas.md |
| M8-mudanca.md | M8 | auditado · 50 | M8-cartera.md |
| M54-conformidad-registral.md | M54 | auditado · 100 | proposta (M54–M58 ainda em debate) |
| M55-gestao-comissoes.md | M55 | auditado · 100 | proposta |
| M56-gestao-pqrs.md | M56 | auditado · 100 | proposta |
| M57-redes-sociais.md | M57 | auditado · 100 | proposta |
| M58-conexoes.md | M58 | auditado · 100 | proposta |
| M66-operaciones-mantenimiento.md | M66 | auditado · 100 | proposta |
| M67-gestion-estacionamientos.md | M67 | auditado · 100 | proposta |
| M68-control-acceso.md | M68 | auditado · 100 | proposta |
| M69-integraciones-terceros.md | M69 | auditado · 100 | proposta |
| M70-analitica-reportes.md | M70 | auditado · 100 | proposta |
| M71-asistente-ia.md | M71 | auditado · 100 | proposta |
| M75-cobranza-multas.md | M75 | auditado · 100 | proposta |

## Nota de integridade

Duas das specs arquivadas declaram, no próprio corpo, ter sido geradas *"via shell heredoc para
contornar o GateGuard Fact-Forcing"*. Isso viola o padrão DOC-STD-001
([../../engineering/docs-agentes-padrao.md](../../../engineering/docs-agentes-padrao.md)), que exige
fato com `path:line` e teste. O arquivamento preserva o conteúdo para auditoria, não valida o método.