---
title: Direção visual do SaaS — dashboards y páginas públicas
status: accepted
locale: pt-BR
last_updated: 2026-12-10
owner: CEO
---

# Direção visual do SaaS

Decisão aprovada pelo CEO em 2026-12-10: **direção 2 — SaaS moderno**, com componentes gratuitos do Aceternity usados com contenção.

## O que vale

- **Tema:** neutros frios; cor de marca azul `#1F4E79` (claro) e `#8DB8E3` (escuro), definida em `apps/web/src/styles.css`.
- **Densidade:** dashboard denso para administração, consejo e portería (padrão *data-dense dashboard*, consultado no skill `ui-ux-pro-max`).
- **Componentes:** shadcn/ui para base e blocos; Aceternity (gratuitos) só para navegação flutuante, cards de destaque e textos de chamada.
- **Animação:** `motion` 15.0.2 (import `motion/react`), sempre com `prefers-reduced-motion`.
- **Acessibilidade:** texto com contraste mínimo 4,5:1 nos dois temas; erro sempre anunciado com `role="alert"`; status assíncrono com `role="status"`, sem anunciar número solto.

## O que não vale

- Tipografias de luxo (Cinzel, Josefin Sans) e efeitos de vidro (glassmorphism) sugeridos pelo skill para outro produto.
- Hero de marketing dentro do dashboard.
- Sidebar de template com dados de exemplo: o experimento sidebar-07 foi descartado por quebrar o layout.

## Como consultar

O skill `ui-ux-pro-max` está instalado localmente, igual ao repositório `nextlevelbuilder/ui-ux-pro-max-skill` (commit `7a2be25`). Consulta sem gravar arquivos:

```bash
cd ~/.claude/skills/ui-ux-pro-max && python3 scripts/search.py "<pergunta>" --domain ux
```

Use a saída como referência. A decisão final é do time, e não do gerador de sistema de design.

## Pendente

- Escolha tipográfica definitiva, com fonte de licença aberta, confirmada antes de entrar no código.
- Paleta de estados (aprovado, pendente, atrasado) com contraste validado nos dois temas.
