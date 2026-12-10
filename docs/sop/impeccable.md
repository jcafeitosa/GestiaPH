---
title: SOP — Impeccable (design) no GestiaPH
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CEO (aprovação registrada em 2026-12-10)
---

# SOP — Impeccable no GestiaPH

Impeccable (https://impeccable.style/) é o padrão de UX/IX adotado para as páginas públicas e os dashboards. Esta página registra a revisão feita antes da instalação e as regras de uso.

## 1. O que foi instalado

| Item | Valor verificado |
| --- | --- |
| Plugin | `impeccable@impeccable` 4.13.1, escopo **projeto** (`.claude/settings.json`) |
| Marketplace | `pbakaus/impeccable`, commit `6b31da1` (2026-12-09 17:28 -0800) |
| Motor | 0.1.35, baixado pelo script do skill de GitHub Releases (`engine-v0.1.35`) |
| Verificação do motor | SHA-256 em `engine-checksums.txt`, **que vem do mesmo repositório** |

## 2. Revisão do pacote (feita antes de instalar, sem executar nada)

- **Hooks** (`plugin/hooks/hooks.json`): `SessionStart`, `PostToolUse` (`Edit|Write`) e `Stop` chamam o script `scripts/impeccable hook`. Eles rodam em **toda sessão e em toda edição**, no timeout de 5 s.
- **Script** (`scripts/impeccable`, shell POSIX, 15 KB): procura o motor em `$IMPECCABLE_BIN`, no ao lado, em `~/.impeccable/bin/` e em um cache; se não achar, **baixa com `curl` ou `wget`** do GitHub Releases e executa com `exec`.
- **Risco principal:** o binário nativo que roda é o que vem do download. A conferência de SHA-256 usa um arquivo do mesmo repositório, então protege contra corrupção, **não contra comprometimento do repositório**.
- **Escrita fora do projeto:** `~/.impeccable/bin/` e o cache. Escrita no projeto: `.impeccable/` (configuração) e `.claude/settings.json` (plugin).

## 3. Regras de uso

1. **Versão:** o pin é a versão revisada acima. Atualizar exige nova revisão e nova linha no catálogo.
2. **Edições:** os hooks validam cada `Edit`/`Write` de UI. Achados são sinais para revisar, não vereditos (ver docs do Impeccable).
3. **Não aceitar achados sem leitura.** Ignorar uma regra exige justificativa registrada (`ignores add-value`).
4. **Dados reais:** o comando `live` não roda sobre dados de produção.
5. **Dependência de runtime:** nenhuma. O Impeccable é ferramenta de desenvolvimento; não entra no bundle da aplicação.
6. **Mudança de escopo:** instalar em nível de usuário (todos os projetos) exige nova aprovação.

## 4. Como o time usa

- Sistema visual: `/impeccable document` gera `DESIGN.md`; `/impeccable init` gera `PRODUCT.md`. Os dois são revisados por pessoa antes do commit.
- Por superfície: `critique` e `audit` antes de cada PR de página pública ou dashboard. A ordem por página está em `docs/programa/` (design, Fase F0–F8).
- Acessibilidade: `audit` cobre WCAG; o critério de aceite está no memorando de acessibilidade.

## 5. Pendências

- Verificar a assinatura do repositório (`pbakaus/impeccable`) antes da próxima atualização.
- Decidir se o hook de `Stop` continua ativo no projeto após a primeira semana de uso.
