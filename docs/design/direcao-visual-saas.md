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

- **Tema:** neutros frios; cor de marca azul `#1F4E79` (claro) e `#8DB8E3` (escuro), em `apps/web/src/styles.css`. Três modos: claro, escuro e sistema, alternados por um único ícone (`ThemeToggle` em `apps/web/src/components/app/ThemeToggle.tsx`, usado no app e no login); o rótulo acessível diz o próximo tema, "Cambiar a …". Tema escuro por classe `.dark` (variante `dark` do Tailwind v4); preferência salva na chave `gestiaph-theme` do localStorage.
- **Densidade:** dashboard denso para administração, consejo e portería (padrão *data-dense dashboard*, consultado no skill `ui-ux-pro-max`).
- **Componentes:** shadcn/ui para base e blocos; Aceternity (gratuitos) só para navegação flutuante, cards de destaque e textos de chamada.
- **Animação:** `motion` 15.0.2 (import `motion/react`), sempre com `prefers-reduced-motion`.
- **Acessibilidade:** texto com contraste mínimo 4,5:1 nos dois temas; erro sempre anunciado com `role="alert"`; status assíncrono com `role="status"`, sem anunciar número solto.
- **Estados:** tokens `--status-success`, `--status-warning`, `--status-danger`, `--status-info`, `--status-neutral` e seus pares `-bg`, em `apps/web/src/styles.css` (expostos como `--color-status-*`). Contraste texto/fundo medido no cabeçalho de `styles.css`. Claro: success 5,40; warning 7,21; danger 6,05; info 7,89; neutral 6,92. Escuro: success 9,48; warning 10,07; danger 8,39; info 7,54; neutral 9,85. `apps/marketing/src/styles/global.css` espelha esses valores; alterar os dois juntos.
- **Navegação:** sidebar de template com dados de exemplo: o experimento sidebar-07 foi descartado por quebrar o layout.
- **Registro 2026-12-10:** sidebar shadcn adotada no app, gerada pela CLI em `apps/web/src/ui`, em substituição ao experimento descartado.
- **Referência visual principal:** livekit.com, desde 2026-12-10. Substitui os dashboards CRM do Dribbble (busca "dashboard crm"), indicados pelo Main antes dessa data e sem arquivo de referência no repo.
- **Tipografia do app:** Space Grotesk nos títulos e Inter no texto, carregadas localmente pelos pacotes `@fontsource-variable` (ambas com licença aberta, SIL OFL). A escolha tipográfica do sitio público continua em Pendente.
- **Protocolo de equipe:** toda decisão visual passa por critic e judge antes de virar código.

## O que não vale

- Tipografias de luxo (Cinzel, Josefin Sans) e efeitos de vidro (glassmorphism) sugeridos pelo skill para outro produto.
- Hero de marketing dentro do dashboard.

## Como consultar

O skill `ui-ux-pro-max` está instalado localmente, igual ao repositório `nextlevelbuilder/ui-ux-pro-max-skill` (commit `7a2be25`). Consulta sem gravar arquivos:

```bash
cd ~/.claude/skills/ui-ux-pro-max && python3 scripts/search.py "<pergunta>" --domain ux
```

Use a saída como referência. A decisão final é do time, e não do gerador de sistema de design.

## Pendente

- Escolha tipográfica do sitio público, com fonte de licença aberta, confirmada antes de entrar no código.
