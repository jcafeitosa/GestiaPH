# GestiaPH — Dashboards da administradora (multi-condomínio) e do condomínio/copropiedad

> **Auditoria B (2026-12-12):** D6 Baileys sem WhatsApp oficial; D21 SAC canal único condomínio↔administradora e residente↔condomínio, toda saída registrada.

**Frente:** desenho de dashboards (paralela, material local — nenhum PR aberto).
**Assinatura:** System Designer **C** (níveis C/A ativados) + validação **FDE** por fluxo (§5).
**Coordenação:** Lume (centro do círculo, `gestiaph-time-papeis.md`).
**Base:** `gestiaph-arquitetura.md`, `gestiaph-modulos-relatorio.md` + grupos em
`` (auditoria 2026-12-12), clone `GestiaPH` (HEAD local
`d12ff906`; `apps/web/src/features/*`, `docs/specs/modulos/`, `docs/product/personas-consejo-roles-rbac.md`).
**Idioma:** documento em pt-BR; toda copy/rota proposta ao usuário em **es-CO** (regra do repo).
**Escopo desta entrega:** L1 administradora + L2 condomínio (administración, consejo,
portería/vigilancia, personal/mantenimiento, revisor fiscal, contador). Plataforma L0,
residente e profesionales classe residente são das frentes irmãs; aqui só aparecem nos
cruzamentos. Profesionales **classe condomínio** (contador, revisor fiscal, abogado de
cobranza, empresa de vigilancia/aseo, proveedores M24/M43) estão dentro.

> **Tese central (SD):** hoje o GestiaPH tem **um** dashboard de condomínio razoável
> (shells `/admin`, `/consejo`, `/porteria`, `/directorio` sobre APIs reais) e **zero**
> dashboard de administradora: o papel `director` existe no RBAC, mas cai nas telas de
> um único condomínio ativo, sem visão de carteira. Como quem compra e implanta na
> Colômbia é a administradora (ela traz 5–50 conjuntos de uma vez), o buraco L1 é o
> maior risco comercial do desenho atual — maior que qualquer tela L2 faltante.
> A correção não é um segundo produto: é uma **camada de carteira** (agregados +
> drill-down com troca de contexto auditada) sobre os shells L2 que já existem,
> respeitando a regra de ouro do repo: **nenhuma consulta L1 cruza `coproperty_id`
> por baixo do RLS** — agregado L1 é projeção explícita, detalhe é sempre dentro do
> contexto de um condomínio.

---

## 0. Números crus (estado × alvo)

Contagem de telas = rotas em `apps/web/src/features/*/routes.ts` (44 rotas no app
inteiro) restritas ao escopo desta entrega, conferidas arquivo a arquivo.

| Superfície | Telas hoje | Evidência | Telas alvo (§2) | Falta |
|---|---:|---|---:|---:|
| **Administradora L1** (carteira multi-condomínio) | **0** | nenhum `features/administradora/`; `director` só aparece como papel extra em `administracion/routes.ts` e `directorio/routes.ts` | 12 | 12 |
| **Contador** (multi-condomínio) | **0** próprias | `accountant` pousa em `/consejo` por decisão CEO 2026-12-11 (`components/app/nav.ts`, `HOME_GROUP`) "até o painel de finanças existir" | 6 | 6 |
| **Administración L2** (`/admin/*` + intranet/proveedores) | 9 | `AdminPage`, `AdminReservasPage`, `AdminTareasPage`, `PlantonPage`, `PqrsDetailPage`, `EquipoPage`, `AdminIntranetPage`, `AdminInvitacionesPage`, `AdminOfertasPage` | 16 | 7 |
| **Consejo + revisor fiscal** (`/consejo/*`) | 5 | `ConsejoPage`, `ConsejoAprobacionesPage`, `ConsejoCalendarioPage`, `ConsejoRendicionPage`, `ConsejoFinanzasPage` | 8 | 3 |
| **Portería/vigilancia** | 2 | `PorteriaPage` (540 l., só leitura) + `IntercomPage` (`/intercomunicador/:unitId`) | 6 | 4 |
| **Directorio/onboarding** | 5 | `UnidadesPage`, `CoeficientesPage`, `PersonasPage`, `ImportarPage`, `ConfiguracionPage` | 6 | 1 |
| **Documentos (staff)** | 2 | `DocumentosPage`, `DocumentoDetailPage` | 2 | 0 |
| **Personal/mantenimiento** | 0 próprias | `staff` compartilha `/admin`, `/admin/reservas`, `/admin/tareas`, `/admin/planton` | 4 (compartilhadas, visão filtrada) | 0 rotas novas, 4 visões |
| **Total do escopo** | **23** | | **52** (48 rotas + 4 visões) | **29** |

Leitura honesta: das 23 telas existentes, **todas leem API real** (sem mock nas
features do escopo; endpoints em §2.4) — o problema não é tela fake, é **cobertura**:
dinheiro (M8/M9/M13), operação de portería (M3/M4) e carteira L1 não têm superfície.
Isso bate com a auditoria: M14 dashboards 40%, M3 20%, M8 18%, M13 25%, M74 25%.

```
Telas do escopo   ██████████░░░░░░░░░░ 23/52 (44%)
Administradora L1 ░░░░░░░░░░░░░░░░░░░░  0/12 (0%)
Condomínio L2     ████████████░░░░░░░░ 23/34 (68%)
Contador          ░░░░░░░░░░░░░░░░░░░░  0/6  (0%)
```

---

## 1. Hierarquia, papéis e permissões

### 1.1 Hierarquia de tenancy (o que o código já impõe)

```
L0  Plataforma GestiaPH          platform_* (grant global, fora desta entrega)
 │
L1  Administradora               management_company  (empresa administradora)
 │    └── vínculo ACTIVE ──▶ coproperty_management (status, started_at, ended_at)
L2  Condomínio / copropiedad     coproperty  ← tenant do RLS (app.coproperty_id)
 │    └── torres/bloques → unidades (apartamentos, casas, locales, parqueaderos, depósitos)
L3  Unidade                      unit (coeficiente de copropiedad, Ley 675)
```

Fatos do código que o desenho **não** pode violar:

1. **O tenant do RLS é a copropiedad**, não a administradora: GUCs por requisição
   `app.coproperty_id` + `app.management_company_id` (`apps/api/src/tenant/rls.ts`),
   FORCE RLS desde a 0083. Toda tabela de negócio carrega `coproperty_id`.
2. **Membership é por copropiedad**: `memberships(user, coproperty_id,
   management_company_id, roles[])` — contrato em `packages/contracts/src/session.ts`
   (`membershipSchema`). Não existe membership "da administradora" sem condomínio:
   um gerente com 20 conjuntos tem **20 memberships** `director`. Isso é desenho
   deliberado e bom (revogar um condomínio não derruba os outros), mas significa que
   **toda visão L1 é uma agregação sobre N memberships**, nunca uma consulta solta.
3. **O escopo da administradora só vale com vínculo ACTIVE**: desde a migration 0085,
   `management_company_id` da membership só é aceito se existir link ACTIVE em
   `coproperty_management` (`apps/api/src/tenant/guard.ts:79-98`); sem link, o escopo
   é `null` (fail-closed). A administradora **não cria o vínculo sozinha** (regra de
   produto testada em `coproperty-management-rls.test.ts`): quem vincula é a
   plataforma/onboarding, e a copropiedad pode suspender/encerrar. Isso é exatamente
   o M31 (cambio de administradora) em embrião — e protege o condomínio de ser
   "capturado" pela administradora, ponto que o consejo sempre pergunta na venda.
4. **Troca de contexto já existe e é auditada**: `POST /v1/session/active-coproperty`
   + `apps/web/src/auth/switch-coproperty.ts` (registra `coproperty.switch`), lista de
   memberships em `GET /v1/session/memberships`, seletor no shell
   (`auth/SidebarAccount.tsx`). O desenho L1 **reusa** isso; não inventa sessão nova.
5. **Seed já modela a hierarquia**: 2 administradoras (MC_A com conjuntos A e B, MC_B
   com C) e links ACTIVE (`apps/api/src/db/seed/modules/tenants.ts`) — mas **nenhum
   usuário demo é `director`** (`seed/modules/users.ts`: admin, contador, portería,
   staff, residente, copropietario; sem gerente multi-condomínio, sem consejo, sem
   revisor fiscal). A demo hoje não consegue mostrar a história L1 nem a de consejo.

**Caso-limite que o desenho precisa abraçar:** condomínio **autoadministrado**
(administrador pessoa natural eleito pela asamblea, comum em conjuntos pequenos/médios)
e administradora de **um só** conjunto. Hoje o modelo exige `management_company_id`
sempre — na prática, uma "administradora de si mesmo". Recomendação SD: manter o
modelo (uniformidade de RLS vale mais que pureza conceitual), mas a UX nunca obriga o
autoadministrado a ver a camada L1: com 1 membership `admin_ph` e nenhum `director`,
o pouso é direto em `/admin` e o seletor de contexto some. Decisão D-1 (§5.4).

### 1.2 Papéis da administradora (L1)

| Papel (produto es-CO) | `role_id` | Estado | Quem é na vida real | Escopo |
|---|---|---|---|---|
| **Gerente / Director de administradora** | `director` | existe no RBAC, **sem shell** | dueño/gerente da empresa; responde pela carteira perante cada consejo | todas as copropiedades com membership `director` + link ACTIVE |
| **Contador multi-condomínio** | `accountant` | existe, pousa em `/consejo` (provisório) | contador externo ou da administradora que leva 5–30 conjuntos em Siigo/Helisa | idem, só superfície fiscal/financeira |
| **Soporte / Coordinador de operaciones** | **`management_support` (novo)** | **não existe** | coordinador que atende PQRS escaladas, supervisa administradores de cada conjunto, cobre vacaciones | subconjunto da carteira atribuído pelo gerente |
| Administrador de conjunto (empregado da administradora) | `admin_ph` (L2) | existe | o administrador que a empresa põe em cada conjunto | 1..N condomínios, um contexto por vez |

Por que papel novo para soporte e não reusar `staff`: `staff` é personal **do
condomínio** (todero, aseo) e hoje enxerga `/admin` inteiro (reservas, tareas, PQRS).
Dar `staff` ao coordinador da administradora vazaria a operação interna do conjunto
para a empresa e misturaria dois empregadores diferentes no mesmo papel — o consejo
reclama, e com razão (Ley 1581: a administradora é encargada, não dueña dos dados).
`management_support` nasce com grant por condomínio (membership normal), leitura
operativa + escrita só em PQRS/SAC e tareas asignadas, **sem** dinero nem directorio
completo. Custo: 1 role_id novo em `auth/roles.ts` + `INVITABLE_ROLES` +
`COPROPERTY_ROLE_IDS` + labels es-CO — sem migration (roles é array).

Inconsistência a corrigir junto (achado A): `supervisor_seguridad` existe em
`apps/api/src/auth/roles.ts` e `INVITABLE_ROLES` e no `types.ts` da web, mas **falta
em `COPROPERTY_ROLE_IDS`** (`packages/contracts/src/session.ts`) — membership com esse
papel quebra o parse do contrato de sessão. Dono: Integrações/API + Segurança.

### 1.3 Sub-papéis do condomínio (L2)

| Papel (es-CO) | `role_id` | Natureza | Observação de campo (FDE) |
|---|---|---|---|
| Administrador PH | `admin_ph` | empregado da administradora **ou** autoadministrado | representante legal da copropiedad (Ley 675 art. 50); assina, contrata, responde |
| Presidente del consejo | `presidente_consejo` | copropietario eleito, voluntário | aprova urgências, convoca asamblea, avalia a administradora (M32-C) |
| Consejero | `consejero` | idem | leitura + voto em aprovações |
| Tesorero del consejo | `tesorero_consejo` | idem | aprova pagamentos acima do umbral (M36+M35) |
| Secretario del consejo | `secretario_consejo` | idem | actas, publicação de documentos GOV |
| Revisor fiscal | `revisor_fiscal` | profissional externo (contador público), obrigatório acima de certos umbrais | **independente da administradora** — nunca pode ser empregado dela; leitura fiscal + dictamen |
| Contador del conjunto | `accountant` | externo ou da administradora | mesmo papel do L1, escopo de 1 condomínio |
| Portería / Vigilancia | `porteria` | empregado da **empresa de vigilancia** terceirizada, turnos 12h | rotatividade alta, muitas vezes sem email corporativo |
| Supervisor de seguridad | `supervisor_seguridad` | da empresa de vigilancia | rondas, minuta, novedades (M21) |
| Personal / Mantenimiento | `staff` | todero, aseo, jardinería — direto ou terceirizado | fecha OT com foto pelo celular |
| (Residente/copropietario) | `residente`, `copropietario` | — | frente irmã; aqui só cruzamentos |

Regra já registrada e mantida: **`admin_ph` não substitui o consejo em votos** (M10/M36)
— pode ver estado, não votar (`docs/product/personas-consejo-roles-rbac.md`). E o
inverso também vale no desenho: consejo **não opera** (não registra visita, não fecha
PQRS, não gera cuota) — fiscaliza e aprova. Essa separação é o que vende para o
consejo e o que protege a administradora de acusação de manipulação.

### 1.4 Matriz de permissões (alvo; ✔ escreve · ◐ escreve limitado · ○ só lê · — sem acesso)

| Capacidade | Gerente `director` | Soporte `mgmt_support` | Contador `accountant` | Admin `admin_ph` | Consejo (pres./cons./tes./secr.) | Revisor fiscal | Portería | Personal `staff` |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Carteira L1 agregada (todos os conjuntos) | ✔ | ○ (atribuídos) | ○ (fiscal) | — | — | — | — | — |
| Entrar num condomínio (troca de contexto) | ✔ | ✔ | ✔ | ✔ | ✔ (o seu) | ✔ (o seu) | ✔ (o seu) | ✔ (o seu) |
| Directorio: unidades/coeficientes/personas | ○ | — | ○ | ✔ | ○ | — ¹ | — | — |
| Importar onboarding (Excel/CSV) | ✔ | ◐ | ◐ (saldos) | ✔ | — | — | — | — |
| Cuotas/cartera: gerar, acordos, mora | ○ agregado | — | ✔ | ✔ | ○ agregado | ○ | — | — |
| Pagos/conciliación | ○ | — | ✔ | ◐ | ○ (tesorero aprova) | ○ | — | — |
| Contabilidad/DIAN/libros | ○ | — | ✔ | ○ | ○ | ○ + dictamen | — | — |
| PQRS: responder/fechar | ○ | ✔ escaladas | — | ✔ | ○ | — | ◐ radicar novedad | ◐ asignadas |
| Portería: visita/paquete/minuta | ○ | ○ | — | ◐ | ○ | — | ✔ | — |
| Reservas zonas comunes | ○ | — | — | ✔ | ○ | — | ○ (entrega) | ◐ |
| Mantenimiento/OT | ○ | ◐ asignar | — | ✔ | ○ | — | ◐ reportar | ✔ fechar c/ foto |
| Comunicaciones/intranet | ◐ | ◐ | — | ✔ | ○ | — | — | — |
| Documentos M16 | ○ | — | ◐ FIN | ✔ | ◐ por categoria ² | ○ FIN | — | — |
| Aprobaciones/firma M36 | — | — | — | ◐ solicita | ✔ vota/assina | ◐ balance | — | — |
| Asamblea M10 (convocar/votar/acta) | — | — | — | ◐ convoca a pedido | ✔ | ○ | — | — |
| Proveedores/contratación M24/M43 | ✔ carteira | ◐ | ○ | ✔ conjunto | ◐ ofertas (pres./secr.) | ○ ofertas | — | — |
| Equipo: convidar/remover papéis | ✔ L1+L2 | — | — | ✔ L2 ³ | — | — | — | — |
| Configuración del conjunto | ◐ | — | ◐ fiscal | ✔ | — | — | — | — |
| Soporte a la plataforma (tickets) | ✔ | ✔ | ◐ | ✔ | ◐ | — | ◐ | — |

¹ Hoje fiscal leva 403 em directorio (`directorio/routes.ts`, espelha o backend) —
mantido: revisor não precisa de personas, precisa de libros. ² Matriz por categoria
já implementada em `documentos/rules.ts` (GOV/REG/LEG/FIN/PRV/INS/SST) — é o melhor
exemplo de permissão fina do repo e o padrão a copiar. ³ Hoje `/admin/equipo` é só
`admin_ph`; alvo: gerente também, e **remover/suspender** membership (hoje só convida —
lacuna P0 da auditoria M2: ex-funcionário mantém acesso).

**Princípios que a matriz obedece** (SD, para não regredir):
1. **Agregado L1 ≠ detalhe L2.** Gerente vê recaudo/mora/PQRS vencidas **por conjunto**
   sem entrar; para ver a unidade devedora, entra no contexto (auditado) — e mesmo
   assim, saldo por unidade no L1 só com grant explícito (decisão D-2, Ley 1581).
2. **Quem opera não aprova o próprio gasto** (admin solicita → consejo aprova →
   tesorero libera → contador registra → revisor dictamina). Cinco mãos, como a
   Ley 675 espera.
3. **Terceirizados veem o mínimo**: portería não vê dinero nem personas além do
   necessário para anunciar visita; personal não vê cartera. Hoje `staff` vê
   `/admin` com KPIs de PQRS/SAC — apertar (lacuna G-07).
4. **Toda escrita cross-contexto deixa rastro** em `audit_log` (M34, hoje sem
   persistência — P0 transversal que este desenho pressupõe).


---

## 2. Navegação de cada dashboard

Convenções: rotas existentes **não mudam** (deep-links, e2e e memória muscular);
rotas novas em es-CO no mesmo estilo (`/admin/...`, `/consejo/...`). Grupo novo de
sidebar `administradora` e `contador` em `NavGroupId` (`features/types.ts`) +
`GROUP_ORDER`/`GROUP_META` (`components/app/nav.ts`). Pouso (`dashboardFor`):
`director`→`/administradora`, `accountant`→`/contador` (aposenta o desvio para
`/consejo`), `management_support`→`/administradora/operacion`, demais como hoje
(`porteria`→`/porteria`, consejo→`/consejo`, `admin_ph`/`staff`→`/admin`).

### 2.1 Dashboard da administradora — `/administradora` (L1, 12 telas, todas novas)

Pergunta que responde em 10 segundos: *"¿Cómo va mi cartera hoy y dónde tengo que
intervenir?"* Não é um `/admin` maior: é **exceção e comparação** — conjunto saudável
some da tela, conjunto em problema sobe.

| # | Rota proposta | Tela (es-CO) | Conteúdo | Módulos |
|---|---|---|---|---|
| A1 | `/administradora` | **Resumen de cartera** | KPIs da carteira (recaudo del mes %, mora total, PQRS vencidas, OT vencidas, conjuntos sin cierre) + lista de conjuntos ordenada por "salud" (semáforo) com drill-down | M14, M75 |
| A2 | `/administradora/copropiedades` | **Mis copropiedades** | tabela da carteira: unidades, administrador asignado, estado del vínculo, último cierre, alertas; ação "Entrar" (troca de contexto) | M2, M31 |
| A3 | `/administradora/copropiedades/nueva` | **Incorporar copropiedad** | wizard de onboarding (§3.1): datos, vínculo, importación, equipo, puesta en marcha | M1, M62 |
| A4 | `/administradora/finanzas` | **Finanzas de cartera** | recaudo vs presupuesto por conjunto, aging consolidado, mora por antigüedad, honorarios de administración por cobrar | M8, M35 |
| A5 | `/administradora/contabilidad` | **Cierres y obligaciones** | matriz conjunto × mes (cierre, DIAN, exógena, PILA) com vencimentos — a tela que o contador multi abre toda manhã | M13, M44 |
| A6 | `/administradora/operacion` | **Operación y escalaciones** | PQRS vencidas/escaladas de toda a carteira, plantón, novedades de portería graves, OT vencidas; fila de trabajo del soporte | M5, M33, M11 |
| A7 | `/administradora/equipo` | **Equipo de la administradora** | administradores/contadores/soporte por conjunto, cobertura de vacaciones, altas/bajas (revogação imediata) | M2, M52 |
| A8 | `/administradora/proveedores` | **Proveedores de cartera** | contratos marco (vigilancia, aseo, ascensores) que servem vários conjuntos, vencimentos, licitações em curso | M24, M43, M32 |
| A9 | `/administradora/asambleas` | **Asambleas y consejos** | calendário de asambleas ordinarias (ene–mar) de toda a carteira, quórum, actas pendientes de firma, rendición por conjunto | M10, M32, M36 |
| A10 | `/administradora/reportes` | **Reportes y transparencia** | informes para consejos (mensual), benchmark opt-in entre conjuntos, exportações auditadas | M32, M75 |
| A11 | `/administradora/soporte` | **Soporte GestiaPH** | tickets com a plataforma, estado de integraciones (Wompi/DIAN/WhatsApp) por conjunto, sesiones de soporte auditadas | M33, M63 |
| A12 | `/administradora/configuracion` | **Configuración** | datos de la empresa, marca/plantillas de comunicación, políticas por defecto (pronto pago, mora, horarios Ley 2300), roles L1 | M2, M6 |

**Compartilhado vs específico:** A1/A4/A5/A6 são **projeções agregadas** (mesmos
widgets M14 com escopo `management_company`); A2/A3/A7/A12 são **só L1** (não existem
em L2); A8/A9/A10 reusam telas L2 com filtro de carteira. Nenhuma tela L1 edita dado
de um conjunto diretamente — editar é entrar no contexto. Exceção única e deliberada:
atribuir equipe (A7) e políticas por defecto (A12), que são dados da empresa.

### 2.2 Dashboard do contador — `/contador` (6 telas, todas novas)

O contador é profesional classe condomínio **e** multi-condomínio: a mesma superfície
serve o contador de 1 conjunto (entra direto no contexto) e o de 30 (carteira fiscal).

| # | Rota | Tela | Conteúdo | Módulos |
|---|---|---|---|---|
| C1 | `/contador` | **Resumen fiscal** | cierres pendientes, obligaciones por vencer (DIAN, exógena, ICA, PILA), conjuntos sin conciliar | M13, M44 |
| C2 | `/contador/cartera` | **Cartera y recaudo** | cargos, aplicación de pagos, acuerdos, paz y salvo (dentro do contexto) | M8, M9 |
| C3 | `/contador/libros` | **Libros y comprobantes** | PUC, journal, comprobantes de ingreso/egreso, período abierto/cerrado | M13 |
| C4 | `/contador/conciliacion` | **Conciliación bancaria** | extracto vs recaudo Wompi/transferencias, partidas pendientes | M35, M9 |
| C5 | `/contador/facturacion` | **Facturación DIAN** | documentos electrónicos, CUFE, cola PT, notas crédito | M13/INT-DIAN |
| C6 | `/contador/exportar` | **Exportar a Siigo/Helisa** | sync/export limpio, mapeo de cuentas, histórico de exportaciones | M47 |

Hoje: **nada** disso existe como tela; M13 é domínio órfão (25%) e o contador pousa em
`/consejo/finanzas`, que mostra cierre de mês (com estado 501 honesto quando o
backend não tem o dado — `ConsejoFinanzasPage.tsx`). C2–C6 dependem da fatia vertical
M8→M9→M13 (§4.4); C1/C5 podem nascer como matriz de obrigações (M44) antes do livro.

### 2.3 Dashboard do condomínio (L2) — o que existe e o que falta

**Administración (`admin_ph`, `staff` filtrado, `director`/`management_support` em
contexto) — 16 telas alvo:**

| Rota | Tela | Estado hoje (evidência) |
|---|---|---|
| `/admin` | Resumen del conjunto | ✅ `AdminPage.tsx` (674 l.): KPIs PQRS/SAC/reservas/tareas + gráficos, de `/v1/pqrs`, `/v1/sac/tickets` |
| `/admin/pqrs` + `/admin/pqrs/:id` | PQRS | ⚠️ detalhe existe (`PqrsDetailPage`), lista vive embutida no resumen; sem solicitante/prazo/resposta (M5 45%) |
| `/admin/cartera` | Cartera y cuotas | ❌ M8 sem tabela/rota/tela (18%) |
| `/admin/pagos` | Pagos y conciliación | ❌ M9 sem criar intent nem UI (40%) |
| `/admin/reservas` | Reservas zonas comunes | ✅ `AdminReservasPage` sobre `/v1/reservations`, `/v1/common-areas` (M7 65%) |
| `/admin/tareas` | Mantenimiento / OT | ✅ `AdminTareasPage` sobre `/v1/workforce/tasks` (M11 45%); falta preventivo/foto/SLA |
| `/admin/comunicaciones` | Comunicaciones | ❌ M6 sem tela de publicar (35%); intranet ≠ aviso oficial |
| `/admin/intranet` | Intranet/novedades | ✅ `AdminIntranetPage` sobre `/v1/intranet/posts` (M69) |
| `/admin/planton` | Plantón / contactos de emergencia | ✅ `PlantonPage` sobre `/v1/oncall-contacts` |
| `/admin/equipo` | Equipo y roles | ⚠️ `EquipoPage` só convida por email (`/v1/memberships/invitations`); sem remover, sem PIN |
| `/admin/proveedores/invitaciones` + `/ofertas` | Proveedores | ✅ `AdminInvitacionesPage`/`AdminOfertasPage` (M43 70%) |
| `/admin/asambleas` | Asambleas | ❌ M10 domínio órfão (15%) |
| `/admin/documentos` → `/documentos` | Documentos | ✅ fora do prefixo, grupo administracion na sidebar |
| `/admin/configuracion` | Configuración del conjunto | ❌ espalhada (directorio/configuracion é espacial M67) |
| `/directorio/*` (5) | Unidades, coeficientes, personas, importar, configuración espacial | ✅ as 5; importar só CSV |
| `/cuenta/seguridad` | Seguridad de la cuenta (2FA) | ✅ transversal, sem nav |

**Consejo + revisor fiscal (`/consejo`, 8 alvo):** ✅ resumen (`ConsejoPage` sobre
`GET /v1/council/dashboard-summary` — 1 widget real de aprovações M36, resto `null`
honesto), ✅ aprobaciones (`ConsejoAprobacionesPage`, voto real via
`@/api/governance.ts`), ✅ calendario de obligaciones, ✅ rendición, ✅ finanzas/cierre
de mes; ❌ `/consejo/asambleas` (convocatoria, quórum, acta), ❌
`/consejo/transparencia` (portal M32 nível público/interno), ❌ `/consejo/auditoria`
(trilha M34 para revisor/presidente). Revisor fiscal hoje compartilha o shell consejo
inteiro — alvo: mesma navegação, escrita só em dictamen/observaciones (matriz §1.4).

**Portería/vigilancia (6 alvo):** ✅ `/porteria` leitura (visitantes, paquetes,
incidentes, wifi de invitados — `PorteriaPage` + `GuestWifiHeader`), ✅
`/intercomunicador/:unitId` (LiveKit, M15/M65); ❌ registrar visita (pré-registro→
check-in/out, QR), ❌ paquetes registrar/entregar, ❌ minuta digital/novedades,
❌ rondas/pánico (M21). **É a superfície mais distante do alvo em uso diário**: a tela
existe mas o guarda continua anotando no papel, porque não há como **criar** nada nela
(M3 20%, M4 15% — só listam `visitor_log`/log de pacotes).

**Personal/mantenimiento (4 visões sobre rotas existentes):** mis tareas
(`/admin/tareas` filtrada por asignado), cerrar OT con foto, reportar novedad,
mi plantón — mesma rota, permissão e layout de campo (mobile-first, botões grandes,
funciona com luva/pressa). Sem rota nova; exige filtro por asignado + guarda de
responsável (já mergeada no #218) + evidência fotográfica (M11).

### 2.4 Estado atual com evidência (resumo auditável)

- **Registry único**: `features/registry.ts` agrega 14 features; sidebar, breadcrumb e
  acesso derivam dele (`components/app/nav.ts`: `visibleGroups`, `routeAccess`,
  `dashboardFor`). Adicionar L1 = nova feature + grupo, sem tocar no shell. ✔ desenho
  atual sustenta a expansão.
- **Endpoints reais consumidos** pelas telas do escopo: `/v1/pqrs`,
  `/v1/sac/tickets`, `/v1/reservations`, `/v1/common-areas`, `/v1/workforce/tasks`,
  `/v1/oncall-contacts`, `/v1/memberships/invitations`, `/v1/units`, `/v1/persons`,
  `/v1/coefficients/{current,versions}`, `/v1/onboarding/imports`,
  `/v1/space-nodes{,/template,/validation}`, `/v1/documents/{assets,folders}`,
  `/v1/intranet/posts`, `/v1/calls/token`, `/v1/wifi/guest-password`,
  `/v1/governance/rendicion-status`, `/v1/platform/{clients,support-sessions}`.
  **Ausentes** (sem endpoint nem tela): cartera, pagos/intents, contabilidad, visitas
  (criar), paquetes (criar), comunicaciones (publicar), asambleas, carteira L1.
- **KPI calculado no cliente**: `AdminPage` agrega listas na web — não escala para
  carteira de 30 conjuntos nem audita; widget L1/L2 tem que ser consulta do servidor
  com grant (M14 RN-1), mantendo o padrão honesto de `null` em vez de fixture.
- **Importação só CSV** (`ImportarPage.tsx:64` rejeita não-`.csv`) — o Excel real de
  Siigo/Helisa é `.xlsx` (§3.1, lacuna G-02).

### 2.5 Troca de contexto multi-condomínio (desenho)

1. **Pouso por papel**: gerente/contador/soporte pousam na carteira (L1); quem só tem
   papéis L2 pousa no seu shell; quem tem os dois, pousa em L1 com atalho "último
   conjunto" (memória por usuário, não por dispositivo).
2. **Entrar** num conjunto (clique em A1/A2 ou seletor do shell) chama o
   `switchCoproperty` existente → banner persistente no topo: *"Estás en Conjunto
   Residencial X · Administradora Y"* + botão **"Volver a mi cartera"**. Sem banner,
   o gerente edita o conjunto errado — erro clássico de sistema multi-sede, e em
   dinero é irreversível sem estorno.
3. **Deep-link carrega contexto**: link de PQRS/cartera compartilhado por WhatsApp
   entre equipe resolve a copropiedad do recurso, pede troca explícita se diferente
   da ativa e **nunca** troca em silêncio.
4. **Cache isolado por contexto**: query keys já incluem `copropertyId` em todas as
   features do escopo (ex.: `["administracion", copropertyId, "pqrs"]`) — manter como
   regra e testar: trocar de conjunto não pode mostrar dado do anterior nem por um
   frame (vazamento visual entre clientes da mesma administradora é incidente Ley 1581).
5. **Auditoria**: `coproperty.switch` já registrado; alvo: toda escrita feita por
   papel L1 dentro de contexto L2 carrega `actor_scope=management_company` no
   `audit_log` (M34), para o consejo distinguir "a administradora fez" de "nosso
   administrador fez".


---

## 3. Fluxos ponta a ponta

Cada fluxo: atores → passos (com tela/rota) → cruzamentos entre papéis → estado hoje.
Validação FDE de cada um em §5.1 (mesma numeração F1–F7).

### F1. Onboarding de condomínio (Excel Siigo/Helisa → conjunto operando)

**Atores:** gerente/soporte (L1), administrador do conjunto, contador, plataforma (vínculo).
1. Gerente cria a copropiedad em A3 `/administradora/copropiedades/nueva` (razón
   social, NIT, dirección, tipo: residencial/mixto/comercial) → nasce o tenant +
   vínculo `coproperty_management` PENDING→ACTIVE confirmado pela plataforma (a
   administradora não se autovincula, §1.1.3).
2. **Provisionamento idempotente de catálogos** na criação: áreas comunes tipo, tipos
   PQRS com prazo, PUC base, catálogo workforce (cargos/equipes — hoje tenant real
   nasce vazio e criar staff falha; plano do #686), plantillas de comunicación.
   Sem isso o passo 3 importa unidades para um conjunto que não opera.
3. **Importação do Excel real** (`.xlsx` de Siigo/Helisa ou planilha da administradora
   anterior): unidades + coeficientes + propietarios/arrendatarios + saldos de
   cartera inicial. Tela de mapeo de columnas com prévia, relatório de erros **sem
   bloquear tudo** (coeficientes que não somam 100, parqueadero como unidade,
   documento duplicado) e importação parcial com quarentena de linhas ruins.
4. Conferência: coeficientes somam 100% (tolerância configurável), unidades órfãs,
   personas sem unidade; contador valida saldos iniciais contra o último balance.
5. Equipo: convites `admin_ph`, `accountant`, consejo, revisor; staff/portaría sem
   email entram por usuario+PIN (§3, F3). Residentes recebem convite em lote com
   opt-in de WhatsApp (Ley 1581/2300) — sem opt-in, nenhum aviso comercial/cobrança.
6. Puesta en marcha: primeira cuota gerada em modo rascunho, revisão do gerente,
   publicação + aviso M6/M74; checklist de go-live visível em A2 até fechar.

**Hoje:** existe `/directorio/importar` (só CSV, `/v1/onboarding/imports`),
`/directorio/configuracion` (modelo espacial M67, `/v1/space-nodes/template`),
unidades/coeficientes/personas reais (M1 70%). Falta: wizard L1, `.xlsx`/mapeo,
saldos iniciais (depende M8), provisionamento completo, convite em lote com opt-in.
**Cruzamento crítico:** contador assina os saldos iniciais — se a cartera nasce
errada, o conjunto nunca confia no sistema e volta ao Excel (FDE).

### F2. Mês financeiro (cuotas → cartera → contabilidad → DIAN)

**Atores:** contador, admin, residente (paga), consejo/tesorero, revisor, gerente.
1. **Dia 1–5 — generación de cuotas**: cargo mensal por unidade desde coeficiente
   (M1) × presupuesto aprobado en asamblea (M10) + extraordinarias; desconto por
   pronto pago e interesses de mora conforme reglamento (configurável por conjunto,
   default da administradora em A12). Admin revisa rascunho em `/admin/cartera`;
   contador aprova; publica → estado de cuenta + aviso (M74: WhatsApp/email/push
   dentro da janela Ley 2300).
2. **Recaudo**: residente paga PSE/Nequi/Daviplata/tarjeta via Wompi com NIT e conta
   **da copropiedad** (sem conta guarda-chuva da administradora) → intent (M9) →
   webhook idempotente → settlement aplicado à cartera (M8) → comprobante imediato
   (não é FE) → lançamento no livro (M13). Pagamento em efectivo/transferencia:
   admin registra, contador concilia (C4).
3. **Cartera**: aging por antigüedad, acuerdos de pago, cobro persuasivo dentro da
   janela legal, escalação a abogado de cobranza (profesional classe condomínio,
   M22) com histórico exportável; paz y salvo em um clique para quem vende/arrenda.
4. **Egresos**: proveedor fatura → admin registra → aprobación M36 conforme umbral
   (tesorero/presidente) → pagamento → lançamento; OCR de fatura (M48) é acelerador,
   não pré-requisito.
5. **Cierre del mes**: contador fecha período (C3), concilia banco (C4), emite FE
   quando aplicável via PT DIAN (C5), gera informes; consejo vê cierre em
   `/consejo/finanzas`, revisor dictamina, gerente vê a matriz de cierres da
   carteira em A5 — conjunto sem fechar até o dia X vira alerta L1.
6. **Rendición**: informe mensal ao consejo (A10/`/consejo/rendicion`, M32) e
   rendición anual para asamblea; exógena/ICA/PILA no calendário de obrigações (M44).

**Hoje:** é o fluxo **mais quebrado** do produto: M8 é domínio órfão sem tabela
(18%), M9 não cria intent nem tem UI (40%), M13 sem livro/rota/tela (25%), INT-DIAN é
stub manual sem PT. Só existe a leitura de cierre no consejo. Sem F2 não há venda
para administradora — é o coração do negócio dela. **Cruzamento:** cinco mãos
(§1.4 princípio 2) — o desenho de telas tem que tornar impossível o admin aprovar o
próprio gasto e o contador fechar mês com partida fora de balanço.

### F3. Portería dia a dia (<60s, minuta digital)

**Atores:** guarda (`porteria`), supervisor, residente, admin, empresa de vigilancia.
1. **Visitante**: pré-registro pelo residente (QR/código) ou registro na hora:
   documento/placa/foto opcional, unidade destino, anúncio ao residente
   (intercomunicador M15 ou WhatsApp M74 — não depender de app instalado) →
   check-in → check-out. Meta: **<60 segundos** do "buenas tardes" à cancela aberta,
   com fila de domiciliarios atrás.
2. **Paquete/correspondencia**: registrar (foto da etiqueta) → aviso automático ao
   residente → entrega com código/firma → lembrete 72h → devolução se não retirar.
3. **Minuta digital**: novedades do turno (ruído, daño, ingreso de personal de aseo
   por unidade, trasteos com autorização), passagem de turno assinada pelos dois
   guardas, valor probatório (timestamp, autor, imutável após fecho, exportável
   para a empresa de vigilancia e para autoridade).
4. **Emergência**: botão de pânico/novedad grave → plantón (`/admin/planton`, já
   existe) + aviso ao admin/supervisor; rondas com checkpoint (M21) para o supervisor.
5. **Acesso de staff sem email**: guarda/todero entra com usuario+PIN no dispositivo
   da portería (sessão de dispositivo + PIN por pessoa, step-up para ações sensíveis);
   baja imediata quando sai da empresa de vigilancia.

**Hoje:** `/porteria` só **lista** visitantes/paquetes/incidentes e mostra wifi de
invitados; não cria visita nem pacote (M3 20%, M4 15%). O guarda segue na minuta de
papel e o sistema é um espelho atrasado. **Cruzamento:** portería escreve, residente
confirma, admin audita, supervisor revisa minuta, consejo só vê estatística —
nunca o detalhe de quem visita quem (privacidade).

### F4. PQRS (petición, queja, reclamo, sugerencia)

**Atores:** residente, admin/soporte, personal (OT derivada), consejo, autoridade.
1. Radicación (residente, portería em nome dele, ou admin) com **radicado visível +
   fecha de vencimiento** por tipo (prazo legal/reglamento configurável).
2. Triagem: admin/soporte classifica, asigna (personal, proveedor, contador se é
   dinero), responde **dentro do sistema**; residente acompanha e replica.
3. Vencimento à vista: semáforo em `/admin/pqrs`, escalação automática ao soporte L1
   (A6) e depois ao gerente; consejo vê vencidas agregadas no resumen.
4. Fecho com resposta fundamentada; export do expediente completo para responder a
   alcaldía/Inspección de Policía quando escalar.
5. PQRS de manutenção vira OT (M11) sem perder o vínculo com o radicado.

**Hoje:** radicar/listar/detalhe/status com radicado existem (`/v1/pqrs`,
`PqrsDetailPage`, transições `open→in_progress→closed` só `admin_ph`/`staff`);
faltam solicitante, prazo/SLA, histórico, resposta ao residente e eventos (M5 45%).
**Cruzamento:** soporte L1 responde escaladas sem entrar no conjunto "como admin" —
escrita com `actor_scope` auditado (§2.5.5), para o consejo saber quem respondeu.

### F5. Asamblea e consejo (governo)

**Atores:** consejo, admin, copropietarios, revisor, contador, gerente (observa carteira).
1. **Calendário anual**: asamblea ordinaria nos 3 primeiros meses (Ley 675), consejo
   mensal, rendición, vencimentos — visível em `/consejo/calendario` (existe) e
   agregado em A9 para a administradora planejar a temporada ene–mar de toda a carteira.
2. **Convocatoria** com prazo e canal (M6/M74 + cartelera), orden del día, documentos
   adjuntos (presupuesto, estados financieros) em M16.
3. **Asamblea** presencial/virtual/híbrida (LiveKit M65): registro de presença e
   **poderes** (poder digital simples para o vizinho que viaja), quórum por
   coeficientes ao vivo, votação por item com anti-duplo-conteo por unidade.
4. **Acta** gerada no mesmo dia → firma M36 (presidente/secretario) → publicação M16
   GOV → decisões viram tareas/cuotas extraordinarias/orçamento do ano seguinte.
5. **Entre asambleas**: aprobaciones M36 (existe e vota de verdade), rendición M32,
   avaliação da administradora pelo presidente (M32-C) — o gerente vê a nota da
   carteira em A1/A10, não o detalhe de quem votou o quê.

**Hoje:** consejo tem resumen/aprobaciones/calendario/rendicion/finanzas reais;
asamblea é domínio órfão (M10 15%: sem tabela/rota/tela). **Cruzamento:** admin
convoca a pedido do consejo e executa decisões, mas não vota; revisor dictamina
estados financieros antes da asamblea; contador apresenta, não decide.

### F6. Contratación de profesionales classe condomínio

**Atores:** admin/gerente, consejo, proveedores (M24/M43), contador, revisor.
1. Necessidade (vigilancia, aseo, ascensores, abogado de cobranza, contador, revisor,
   obra) → licitación/cotizaciones: convite a proveedores (`/admin/proveedores/
   invitaciones`, existe) → ofertas (`/ofertas`, existe, com presidente/secretario/
   revisor lendo) → comparativo → adjudicação com aprovação M36 conforme monto.
2. Contrato em M16 (categoria PRV/LEG), vigência e renovação no calendário de
   obrigações; contrato marco da administradora (A8) quando serve vários conjuntos —
   cada conjunto adere com seu próprio contrato/acta, **nunca** um contrato guarda-chuva
   que misture NITs.
3. Execução: OT/visitas do proveedor, avaliação, fatura → fluxo de egresos do F2.
4. Profesionales com papel no sistema (contador, revisor, abogado) entram por
   convite com papel próprio e escopo mínimo; empresa de vigilancia/aseo entra via
   supervisor + guardas/personal com PIN (F3.5), não com conta da empresa genérica.

**Hoje:** M43 portal proveedor 70% é dos módulos mais maduros; faltam contrato/vigência
ligados a M16/M44 e a visão de carteira A8. **Cruzamento:** quem contrata (admin/
gerente) ≠ quem aprova monto alto (consejo) ≠ quem paga (tesorero/contador) ≠ quem
fiscaliza (revisor).

### F7. Suporte à plataforma (administradora/condomínio → GestiaPH)

**Atores:** gerente/soporte/admin, plataforma L0 (`platform_support`).
1. Ticket desde A11 (ou `/admin` para autoadministrado) com contexto automático:
   conjunto, tela, erro, última ação — sem o usuário ter que explicar "não funciona".
2. Estado de integrações por conjunto visível antes de abrir ticket (Wompi caído?
   DIAN em cola? WhatsApp sem opt-in?) — metade dos tickets morre aqui.
3. **Sesión de soporte auditada**: plataforma entra no tenant só com consentimento,
   tempo limitado e trilha completa (já existe `/v1/platform/support-sessions` e a
   tela `/plataforma`); o consejo pode auditar depois quem entrou e o quê viu.
4. SAC multinivel (M33): residente→admin→soporte L1→plataforma, cada nível com SLA;
   hoje `/v1/sac/tickets` já alimenta KPI do `/admin`.

**Hoje:** plataforma tem `/plataforma` + `/plataforma/clientes` e support-sessions;
falta o lado cliente (A11) e o estado de integrações. **Cruzamento:** suporte da
plataforma **nunca** opera dinheiro nem aprova nada dentro do tenant — só diagnostica.

### Cruzamentos entre papéis (síntese)

| Cruzamento | Regra de desenho |
|---|---|
| Gerente ↔ consejo | gerente vê agregado e nota de avaliação; consejo vê a própria rendición e pode auditar escritas L1 no seu conjunto |
| Admin ↔ consejo | admin opera e solicita; consejo aprova e fiscaliza; nenhum faz o papel do outro (voto × operação) |
| Contador ↔ revisor fiscal | contador produz, revisor dictamina; revisor nunca é empregado da administradora (independência) |
| Portería ↔ residente | portería registra e anuncia; residente confirma/autoriza; detalhe de visitas não sobe para consejo/gerente |
| Soporte L1 ↔ admin | soporte atende escalação com `actor_scope` auditado; não substitui o admin do conjunto |
| Plataforma ↔ tenant | só via sesión de soporte consentida e auditada; sem acesso silencioso |
| Administradora ↔ administradora | isolamento total: membership+link ACTIVE por conjunto; troca de administradora (M31) revoga escopo sem apagar histórico do conjunto |


---

## 4. Spec por dashboard pronta para desenvolvimento

Regras comuns a todas as fatias (herdadas da auditoria, não reinventar): contrato Zod
em `packages/contracts` antes da rota; policy nova já nasce `TO gestiaph_app` (regra C,
varredura #634); cross-tenant probe por tabela nova; seed demo atualizado no mesmo PR;
copy es-CO; dinheiro em centavos `bigint`, coeficiente em micro-unidades; idempotência
em toda criação (`Idempotency-Key`); evento outbox (M73) só com consumidor nomeado
(M74 é o consumidor padrão); widget sem grant = 403 no servidor, não só escondido na UI.

### 4.1 Dashboard administradora L1 (A1–A12)

- **Escopo:** camada de carteira sobre memberships `director`/`management_support`/
  `accountant` com link ACTIVE. Sem tabela de negócio nova no MVP: projeções de
  leitura sobre dados L2 + registro de widgets M14.
- **Dados/migration:** `dashboard_shell/widget_def/widget_grant/widget_layout`
  (spec M14 já desenhada) + view/materialização de agregados por
  `(management_company_id, coproperty_id, período)` para recaudo/mora/PQRS/OT/cierre.
  Agregado L1 **nunca** lê tabela L2 com GUC de outro tenant: a projeção é populada
  por job/evento dentro do contexto de cada copropiedad e lida com escopo
  `management_company_id` (mesmo padrão sensível do `withPortfolioContext` do M75 —
  revisão Segurança antes da tela). Slot: próximo livre na fila, após #634.
- **Contratos:** `packages/contracts/src/dashboards.ts` novo
  (`GET /v1/dashboards/shells`, `GET /v1/dashboards/{shell_id}?scope_id=`,
  `GET .../widgets/{widget_id}`, `PUT .../layout` — já especificados na spec M14) +
  `portfolio.ts` (`GET /v1/portfolio/coproperties`, `GET /v1/portfolio/summary`).
- **Permissões/RLS:** grant por (shell, widget, papel, escopo); `director` vê a
  carteira inteira, `management_support` só conjuntos atribuídos (membership),
  `accountant` só widgets fiscais. Saldo por unidade fora do L1 por padrão (D-2).
- **Seed demo:** usuário `director` na MC_A (conjuntos A+B) e `management_support`
  só no A; A saudável, B com mora/PQRS vencida/cierre atrasado — a demo tem que
  mostrar o semáforo funcionando, não três conjuntos iguais.
- **Testes:** cross-tenant (gerente da MC_A não vê conjunto da MC_B nem por widget),
  grant negado = 403, troca de contexto limpa cache, e2e de pouso por papel.
- **Aceite:** gerente com 2 conjuntos vê A1 com semáforo correto, entra no B com
  banner, volta à carteira; nenhum dado do B aparece no contexto do A.

### 4.2 Dashboard condomínio L2 — administración/consejo (completar o existente)

- **Escopo:** fechar as 10 telas faltantes (§2.3) na ordem das dependências (§4.4),
  sem redesenhar as 14 que funcionam.
- **Dados:** tabelas dos módulos donos (M8 `billing_charge/ledger_allocation/
  payment_agreement`, M9 settlement/credencial por copropiedad, M5 prazo/histórico,
  M10 `assembly*`, M6 entrega/preferências) — este documento não duplica o plano por
  módulo dos grupos; fixa **que tela consome o quê** e o aceite de superfície.
- **Contratos:** `cartera.ts`, `pagos.ts`, `asambleas.ts` novos; `operations.ts`
  estendido (PQRS); `communications.ts` estendido (publicar/entrega).
- **Permissões/RLS:** matriz §1.4; apertar `staff` (sem KPI de dinero/SAC agregado),
  revisor só leitura + dictamen, consejo sem escrita operativa.
- **Seed:** conjunto demo "primeira semana" (FDE): 2 torres, ~60 unidades, coeficientes
  somando 100, consejo completo (5 papéis), cartera com mora realista, 1 asamblea
  convocada, PQRS vencida e a vencer, avisos publicados.
- **Testes/aceite por tela:** e2e do fluxo F2/F4/F5 completo em sandbox (cuota→pago
  PSE→aplicação→estado de cuenta→lançamento; radicado→resposta→fecho; convocatoria→
  quórum→voto→acta assinada), replay de webhook sem duplicar, voto único por unidade.

### 4.3 Portería/personal — superfície de campo

- **Escopo:** transformar `/porteria` de leitura em operação (F3) + visões de campo
  do personal. Mobile-first/PWA agora, nativa depois (decisão já recomendada na
  auditoria; apps nativas têm zero código e bloqueiam M15/M66/M74).
- **Dados:** M3 `visit/visit_event`, M4 `parcel` v2 + transições, minuta
  (`shift_log/shift_handover`), M21 rondas/pánico; PIN de staff (hash + step-up,
  sessão de dispositivo revogável).
- **Contratos:** `porteria.ts`, `paqueteria.ts` novos; criação idempotente (retry do
  guarda com rede ruim não duplica visita/pacote).
- **Permissões/RLS:** portería escreve só no seu conjunto/turno; leitura de personas
  mínima (nome + unidade para anunciar); minuta imutável após fecho de turno.
- **Seed:** visitas do dia, pacotes pendentes >72h, minuta do turno anterior, guarda
  demo com PIN.
- **Aceite:** registrar visitante sem pré-registro em <60s cronometrado em dispositivo
  modesto; pacote registrado gera aviso M74; passagem de turno exige as duas assinaturas.

### 4.4 Ordem e dependências

```
Higiene (sem migration): papel management_support + supervisor_seguridad no contrato
  + remover/suspender membership + seed director/consejo/revisor + apertar staff
        │
Fila de migrations (um turno por vez): #514 (0106) → #659 → #634 varredura RLS
        │
M74 núcleo (notificações: preferências, templates, fila/retry, WhatsApp oficial,
  push) ── destrava avisos de F1/F2/F3/F4/F5; sem M74 todo fluxo "avisa" no vazio
        │
M3/M4 operação de portería (visita/pacote/minuta) ── valor diário imediato, piloto
M5 prazo/resposta PQRS · M6 publicar/entrega
        │
M8 cartera (tabelas+cuota+estado de cuenta) → M9 intent/settlement/credencial
  → M13 livro interno (C1) → contador C1–C4 → FE/DIAN (C5, depende PT)
        │
L1 carteira A1/A2/A6 (agregados do que já existe: PQRS/OT/reservas) ── pode começar
  antes do dinheiro; A4/A5 só depois de M8/M13
        │
M10 asamblea · M32 transparencia · A8/A9/A10 · M75 benchmark opt-in
```

Leitura da ordem (SD): **M74 antes de tudo que avisa, M3 antes de vender operação,
M8/M9 antes de vender para administradora, L1 em duas ondas** (operativa já, financeira
depois do dinheiro). Inverter L1-financeiro antes de M8 produz dashboard bonito sobre
`null` — exatamente o que a spec M14 proíbe e a demo não pode mostrar.

---

## 5. Validação FDE Colômbia, lacunas, decisões

### 5.1 Validação FDE por fluxo

| Fluxo | Veredito FDE | O que a realidade colombiana exige (e o desenho atende / não atende) |
|---|---|---|
| F1 Onboarding | ⚠️ desenho certo, produto não | Administradora chega com Excel de Siigo/Helisa ou papel, coeficientes que não somam 100, parqueaderos como unidades, arrendatario ≠ propietario. Import só-CSV reprova no primeiro piloto. Onboarding assistido <10 min por conjunto tem que ser provado com Excel real, não com seed. |
| F2 Mês financeiro | ❌ bloqueia venda | Pronto pago e mora são do reglamento de cada conjunto (configurável, não fixo); residente paga PSE/Nequi/Daviplata; copropiedad ESAL com NIT próprio; contador externo não abandona Siigo — export limpio (C6/M47) vale tanto quanto livro interno. Hoje: nada disso opera. |
| F3 Portería | ❌ bloqueia piloto | Guarda terceirizado, turno 12h, sem email, fila de domiciliarios, minuta de papel com valor probatório. Tela de leitura não muda a rotina; <60s + PIN + minuta digital mudam. Hardware existente (citófono velho) manda: nada de prometer marca sem acta de lab. |
| F4 PQRS | ⚠️ meio caminho | Radicado com vencimento visível é o que o residente cobra e a alcaldía pede; resposta fora do sistema (WhatsApp pessoal do admin) destrói o expediente. Export para autoridade é requisito, não extra. |
| F5 Asamblea/consejo | ⚠️ consejo ok, asamblea não | Ordinaria ene–mar concentra a carteira inteira (A9 é tela de temporada); poder em papel continua existindo — poder digital simples, sem exigir firma digital paga do vizinho. Acta impugnável se quórum/coeficiente errar: snapshot de coeficiente é inegociável. |
| F6 Contratación | ✅ mais perto | M43 maduro; risco é jurídico-operativo: contrato marco não pode misturar NITs; revisor/contador independentes da administradora. Desenho atende. |
| F7 Suporte | ⚠️ falta lado cliente | Administradora liga antes de abrir ticket; estado de integrações visível + sesión auditada é o que o consejo exige para aceitar suporte da plataforma dentro do tenant. |

**Transversal FDE:** WhatsApp é o canal real (cartelera do elevador é o segundo;
email ninguém lê) — com opt-in, template oficial e janela Ley 2300 para cobrança;
aviso de crise (corte de água, ascensor) precisa furar a janela com justificativa
registrada. Seed demo tem que parecer copropiedad real (nomes, mora, PQRS vencida),
porque a demo é vendida para quem opera conjunto todo dia e fareja fixture em segundos.

### 5.2 Lacunas por severidade, com dono

| ID | Sev. | Lacuna | Dono |
|---|---|---|---|
| G-01 | **P0** | Sem dashboard L1: `director` sem shell/carteira; quem compra (administradora) não se vê no produto | SD + ARQ (M14) |
| G-02 | **P0** | Onboarding só CSV; Excel Siigo/Helisa `.xlsx` + mapeo + saldos iniciais inexistentes | INT + FDE (M1/M47) |
| G-03 | **P0** | Dinheiro sem superfície: M8 sem tabela/tela, M9 sem intent/UI, M13 sem livro; contador pousa em `/consejo` | DB + INT (M8/M9/M13) |
| G-04 | **P0** | Portería só lê: sem criar visita/pacote/minuta; guarda segue no papel | SD + FDE (M3/M4) |
| G-05 | **P0** | M74 gargalo: sem WhatsApp/push/preferências, nenhum fluxo avisa de verdade | INT (M74) |
| G-06 | **P0** | Sem remover/suspender membership nem PIN de staff: ex-funcionário mantém acesso; guarda sem email não entra | SEG + SD (M2) |
| G-07 | P1 | `staff` vê `/admin` inteiro (KPI PQRS/SAC); terceirizado com visão além do mínimo | SEG |
| G-08 | P1 | `supervisor_seguridad` fora de `COPROPERTY_ROLE_IDS`; papel `management_support` inexistente | INT + SEG |
| G-09 | P1 | PQRS sem solicitante/prazo/histórico/resposta/export p/ autoridade | SD (M5) |
| G-10 | P1 | KPI calculado no cliente (`AdminPage`); sem registro de widgets/grants M14 | ARQ + DB |
| G-11 | P1 | Seed sem `director`/consejo/revisor/contador-multi; demo não conta a história L1 nem governo | FDE + DP |
| G-12 | P1 | Asamblea sem tabela/tela (M10); temporada ene–mar sem superfície A9 | SD + DB |
| G-13 | P1 | Provisionamento de catálogos em tenant novo incompleto (workforce #686 é só o primeiro) | ARQ + DB |
| G-14 | P2 | Transparencia M32, auditoria M34 sem tela para consejo/revisor; `audit_log` sem persistência | SEG + DB |
| G-15 | P2 | Benchmark entre conjuntos (M75) e reportes A10 — só com opt-in e projeção revisada | ARQ + SEG |
| G-16 | P2 | Cambio de administradora (M31) sem fluxo: vínculo existe no banco, traspaso não tem UX | SD + FDE |

### 5.3 Números crus (fecho)

- Telas do escopo: **23 existentes / 52 alvo (44%)** — L1 **0/12**, contador **0/6**,
  L2 **23/34 (68%)** (§0). Das 23, todas leem API real; 0 mocks nas features do escopo.
- Módulos que sustentam estes dashboards (auditoria 2026-12-12): M14 40%, M1 70%,
  M2 75%, M5 45%, M7 65%, M11 45%, M43 70% × M3 20%, M4 15%, M8 18%, M9 40%, M10 15%,
  M13 25%, M74 25%. **0 módulos completos** no catálogo inteiro (74, média ≈27%).
- Papéis: 18 `role_id` no RBAC, 1 faltando no contrato de sessão
  (`supervisor_seguridad`), 1 a criar (`management_support`), 3 sem shell próprio
  (`director`, `accountant`, `supervisor_seguridad`).

### 5.4 Decisões só do Julio (com recomendação SD+FDE)

| ID | Decisão | Recomendação |
|---|---|---|
| D-1 | Condomínio autoadministrado: camada L1 invisível ou modelo próprio sem `management_company`? | **L1 invisível**: manter modelo uniforme de RLS; UX esconde carteira/seletor com 1 conjunto e sem papel L1. |
| D-2 | Gerente L1 vê saldo/mora **por unidade** ou só agregado por conjunto? (Ley 1581) | **Agregado por padrão**; detalhe só entrando no contexto (auditado) ou com grant explícito do conjunto. |
| D-3 | Criar papel `management_support` ou reusar `staff` para soporte da administradora? | **Criar**: empregadores e escopos diferentes; reusar vaza operação interna e mistura responsabilidades. |
| D-4 | Contador: livro interno completo (M13) primeiro ou export Siigo/Helisa (M47/C6) primeiro? | **Export primeiro** para o piloto (não brigar com o contador), livro interno em seguida recebendo M8/M9. |
| D-5 | Portería/personal: PWA agora ou esperar apps nativas? | **PWA agora** (nativas = zero código, bloqueiam M15/M66/M74); desenhar offline-first para a minuta. |
| D-6 | WhatsApp: canal oficial com opt-in/template ou atalho não-oficial? | **Só oficial**; atalho põe o número da administradora e a conta da plataforma em risco de banimento. |
| D-7 | Ordem de venda: piloto com administradora multi-conjunto ou conjunto autoadministrado? | **Administradora pequena (3–10 conjuntos)**: valida L1+F1+F2 de uma vez; autoadministrado não prova a tese comercial. |
| D-8 | Honorários da administradora dentro do GestiaPH (cobrar do conjunto pela plataforma)? | **Fora do MVP**: mostrar por cobrar em A4; faturar honorários é outro produto (e outra conversa tributária). |

---

**Assinatura:** System Designer C (desenho, fronteiras, fluxos, spec) — níveis C/A.
**Validação de campo:** FDE (§5.1, lacunas de campo e seed). Handoffs via coordenação
(Lume): G-03/G-05 para Banco de Dados + Integrações/API, G-06/G-07/G-14 para
Segurança, G-10/G-13/G-15 para Arquiteto de Soluções, G-02/G-11 para FDE.
Material local, nenhum PR aberto, conforme a missão.
