---
title: Varredura de páginas web e marketing — 2026-12-11
status: draft
locale: pt-BR
last_updated: 2026-12-11
owner: Líder de design e UX
---

# Varredura de páginas (estática)

Leitura do código de `apps/web` e `apps/marketing` por área. Nada foi renderizado: não há screenshots em dark/light, desktop/mobile nem por papel. Isso depende do stack local e do E2E do QA. Contrastes são estimativas a partir do CSS.

## P0

1. `apps/marketing/Dockerfile:4-5` e `:9-10`: os defaults `PUBLIC_SITE_URL=http://localhost:4321` e `PUBLIC_APP_URL=http://localhost:8080` fazem a guarda de `src/pages/index.astro:22-24` nunca disparar no build Docker. Em produção, "Ya tengo cuenta", canonical, og:url e sitemap apontariam para localhost. Correção: remover os defaults ou falhar o build com `PUBLIC_ENVIRONMENT=production` sem as variáveis.
2. `apps/marketing/src/pages/index.astro:14-17` e `:223`: a página está marcada como bloqueada por G-LEGAL-MKT. Não publicar antes do checklist assinado, e o texto "Texto interino en revisión jurídica" (`Footer.astro:59`) sai junto com o gate.

## P1

**Web: auth, cuenta, inicio**
- `features/auth/strings.ts` (importado por login, registro, recuperar, convite) está fora de `locales/es-CO`, com duplicados divergentes em `es-CO.ts:auth`.
- `features/cuenta/pages/SeguridadPage.tsx:56-85`: `start()` e `verify()` sem try/catch; se a rede falhar, o botão fica em "Preparando…"/"Verificando…" para sempre.
- `SeguridadPage.tsx:31,52-54`: sem `isError` do `usePlatformTwoFactor`; em falha, o formulário de ativação aparece como se o 2FA estivesse desligado.
- `SeguridadPage.tsx:52`: carregamento é só texto, sem skeleton.
- `features/auth/pages/InvitationPage.tsx:127-138`: "reenviar" sem estado de erro nem de pending.

**Web: administración, consejo, directorio**
- Carga infinita sem copropiedade (`enabled: copropertyId !== null`): `AdminReservasPage.tsx:246-250`, `AdminTareasPage.tsx:100-104`, `ConsejoAprobacionesPage.tsx:78-82`, `ConsejoCalendarioPage.tsx:47-51`. Falta estado "sin copropiedad".
- `consejo/pages/CoeficientesPage.tsx:36,285` e `directorio/pages/UnidadesPage.tsx:35`: padrões de valor só aceitam ponto decimal, mas es-CO usa coma. "12,5" dá "valor inválido".
- `administracion/pages/PlantonPage.tsx:95`: excluir contato de plantão sem confirmação.
- `components/app/ConfirmDialog.tsx:37-45`: `AlertDialogAction` fecha o diálogo ao clicar, então o estado pending nunca aparece.
- `AdminPage.tsx:250-255`: gráfico de tendência sem aria-label nem tabela alternativa.
- `Kpi.tsx` (KpiCard/KpiGrid, fora do dashboard-01) em `AdminTareasPage.tsx:161`, `UnidadesPage.tsx:213`, `PersonasPage.tsx:233`, `CoeficientesPage.tsx:183`, `ConsejoFinanzasPage.tsx:90`.

**Web: plataforma, portería, residente, intercom, proveedor**
- `plataforma/pages/PlataformaPage.tsx:118-136` e `residente/pages/ResidenteZonasPage.tsx:54-57`: KPIs fora do dashboard-01 (`ResidentePage.tsx` sem KPI nem gráfico). Migrar para `SectionCards`.
- `porteria/pages/PorteriaPage.tsx:206-313`: em erro, `SectionCard` mostra "0" e "Sin ingresos registrados", o que é dado falso. Mostrar "—" quando `isError`.
- `intercom/pages/IntercomPage.tsx:11-24`: todo o copy fora de `locales/es-CO`. Sem `unitId`, fica "Conectando…" para sempre (`:29-47`).
- `porteria/components/GuestWifiHeader.tsx:8-18`: `guestWifiEs` exportado de componente, fora de locales; `aria-live` em `:52` anuncia a senha a cada rotação.
- `plataforma/pages/PlataformaPage.tsx:111`: `aria-labelledby="plataforma-title"` aponta para id inexistente.

**Marketing**
- `components/landing/Header.astro:40-42`: `data-mode="system"` fixo no HTML; quem tem tema salvo vê o ícone e aria-label de "sistema" até o script rodar.
- Foco em ~2:1 sobre o hero escuro (`Header.astro:15,17,47-51`; `ui/button.tsx:7`; `global.css:36`). WCAG 2.4.7 e 1.4.11 pedem 3:1.
- `components/landing/PilotoForm.astro:14`: borda de campo `#e2e8f0` sobre branco fica em ~1,2:1.
- `Header.astro:28,47-48`: nav de 6 itens com `whitespace-nowrap` pode estourar no breakpoint xl (estimativa, verificar em 1280 px).

## P2

- Web: `SidebarAccount.tsx:19` usa chave de outro módulo (`consejo.devTitle`) no modo dev; `LoginPage.tsx:153-162` botão desabilitado sem texto de ajuda; `AdminPage.tsx:639-642` erro de membership cai em "noPermission"; `PersonasPage.tsx:213-218` sem `aria-expanded`; botões "Editar"/"Eliminar" repetidos sem nome da linha (`PlantonPage.tsx:92-96`, `UnidadesPage.tsx:190-192`); `ChartCard headingLevel 3` sem h2 (`AdminPage.tsx:264-350`, `ConsejoPage.tsx:183-258`); `ConsejoRendicionPage.tsx:46-69` fora de Card; `ConsejoCalendarioPage.tsx:19-50` duplica helpers de `obligation-dates.ts`; `DataTable.tsx:277` sem `aria-busy`; `GuestWifiHeader.tsx:20,33` comentários em português; `ResidentePage.tsx:87` usa `text-success`, que não existe no tema; `IntercomPage.tsx:90-95` aria-pressed com rótulo que muda.
- Marketing: menu móvel sem altura máxima (`Header.astro:63`); `Piloto.astro:55-64` sem CTA real (hero, header e footer apontam para `#piloto`); `ProductShowcase.astro:26-34` baixa a imagem escura mesmo no tema claro; `Profiles.astro:41-49` capturas só claras no escuro.

## Sem achados
- Links internos quebrados: nenhum nas áreas lidas. `/intercomunicador/:unitId` existe, mas não tem link (órfã, não quebrada). `/cadastro` tem redirect em `App.tsx`.
- Marketing: es-CO sem português visível; skip link, landmarks, alt e ordem de headings corretos; tema com um único ícone; `prefers-reduced-motion` respeitado.

## Próximos passos
1. PR P0 do marketing (Dockerfile e gate legal) — dono: CTO/CMO, com nota ao CEO.
2. PRs pequenos por área: web-auth/cuenta; web-admin/consejo/directorio; web-plataforma/porteria/residente/intercom; marketing a11y.
3. E2E por papel e screenshots em dark/light e 390/1440 px com o QA, com o stack local rodando.
