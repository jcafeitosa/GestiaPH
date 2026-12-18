---
title: Desenho do projeto GestiaPH (visão integral)
status: accepted
ceo_accepted: 2026-12-08
locale: pt-BR
product_locale: es-CO
last_review: 2026-12-08
owners: [ceo, sa, sd, cto]
---

# GestiaPH — revisão documental e desenho completo

Documento **único de entrada** para auditoría (o que existe) e **desenho** (como as peças se ligam). Detalhe por fatia aponta para `docs/` versionado; não duplica specs M#.

**Mercado:** Colombia, propiedad horizontal (Ley 675, DIAN, Wompi). **Marca:** GestiaPH. **Gate código:** [acta-gate-4-e0-codigo.md](../archive/2026-12/programa/acta-gate-4-e0-codigo.md) autorizado; **GA** ainda bloqueada por gates em [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md).

---

## 1. Auditoría documental (snapshot 2026-12-08)

| Dimensão | Cobertura | Evidência |
| --- | --- | --- |
| Módulos **M1–M39** | Spec produto **Completo** (doc) | [matriz-completude](../archive/2026-12/programa/matriz-completude-documentacao.md), [catálogo](../archive/2026-12/programa/catalogo-modulos.md) |
| Departamentos **DPT-01–20** | Hubs **Completo** | [modelo-departamentos](../product/modelo-departamentos-perfil-cliente.md) |
| Debates programa | **accepted** CEO (C-level + SD/SA/DP + ondas M32–39) | [debates/README](../archive/2026-12/programa/debates/README.md) |
| ADRs | 001–009 (+ proposed 008) | [adr/README](adr/README.md) |
| Wireframes texto | J1–J18, M21–39, OPS-WF, M35–37 | [programa/wireframes-texto-*](../archive/2026-12/programa) |
| Competidores | 27 vendors, C-001–C-091 | [auditoria-recompetencia](../product/auditoria-recompetencia-2026-12-08.md) |
| Stacks / API | Bun, Elysia, Better Auth, Astro, React | [stack-catalog](../engineering/stack-catalog.md), [análise oficial](../engineering/analise-oficial-bun-elysia-better-auth.md) |

**Pendente real (não é «falta de doc»):** dictámenes Legal/CFO, lab H1 hardware, piloto DIAN/Wompi, CI lint padrões (**G-PATTERN-CATALOG**), Figma opcional, espelho `brain/`.

**Programa documental:** **G-PROGRAM-DOC** + **G-DOC-E0** cumpridos.

---

## 2. Contexto de sistema

```mermaid
flowchart TB
  subgraph personas [Personas]
    L0[Operador GestiaPH]
    L1[Administradora PH]
    L2[Conjunto / consejo]
    L3[Residente / portería]
  end
  subgraph edge [Canais]
    MKT[gestiaph.co Astro marketing]
    WEB[app.gestiaph.co React SPA]
    MOB[Apps iOS Android Residente Campo]
  end
  subgraph core [Core SaaS]
    API[api.gestiaph.co Elysia Bun]
  end
  subgraph data [Dados]
    PG[(PostgreSQL RLS)]
    RD[(Redis)]
    MQ[(MQTT Mosquitto)]
  end
  subgraph ext [Integrações]
    W[Wompi]
    D[DIAN via PT]
    OEM[OEM acceso / reloj]
    G[Google Workspace]
  end
  subgraph gestiaph_channels [GestiaPH]
    WA_INT[Baileys WhatsApp]
    SIGN_M36[GestiaPH Sign]
  end
  L0 --> WEB
  L1 --> WEB
  L2 --> WEB
  L3 --> MOB
  MKT -.->|CTA| WEB
  WEB --> API
  MOB --> API
  API --> PG
  API --> RD
  API --> MQ
  API --> W
  API --> D
  API --> OEM
  API --> WA_INT
  API --> SIGN_M36
  API --> G
```

Referência comercial por capa: [vistas-solucao-l0-l3.md](vistas-solucao-l0-l3.md).

---

## 3. Dashboards e relação cliente-plataforma

```mermaid
flowchart LR
  subgraph platform [Todos são clientes da plataforma]
    DB0[DB-0 L0 Plataforma]
    DBA[DB-A L1 Director]
    DBB[DB-B L2 Admin conjunto]
    DBC[DB-C Contador]
    DBD[DB-D Consejo]
    DBE[DB-E Residente]
    DBF[DB-F Campo]
  end
  DB0 -->|contrato SaaS| DBA
  DBA -->|administra| DBB
  DBB -->|sirve| DBE
  DBB --> DBF
  DBB --> DBC
  DBB --> DBD
```

Detalle widgets y rutas: [mapa-dashboards-completo.md](../archive/2026-12/programa/mapa-dashboards-completo.md), [modelo-clientes-dashboards-integrados.md](../archive/2026-12/programa/modelo-clientes-dashboards-integrados.md).

---

## 4. Contextos delimitados (código alvo)

```mermaid
flowchart TB
  subgraph foundation [Fundação E0]
    ID[identity / Better Auth]
    TN[tenant + RLS]
  end
  subgraph core_ops [Operação núcleo E1–E2]
    ACC[access portería]
    OPS[operations PQRS reservas comms]
    PAY[payments Wompi]
    BILL[billing cartera]
  end
  subgraph fiscal [Fiscal E4]
    ACCT[accounting DIAN NIIF]
    FIN[finance_ops M35]
  end
  subgraph estate [Conjunto M21–26 E5–E6]
    EST[estate_ops]
    WF[workforce staff M11 M39]
  end
  subgraph growth [Marketplace M27–30 E6]
    MKT[marketplace ads]
  end
  subgraph gov [Governança]
    GOV[governance asambleas]
    ACC2[accountability M32]
    CMP[compliance M34]
    SIG[signatures M36]
  end
  subgraph platform_ctx [Plataforma]
    PLT[platform L0 SAC-L0 M37]
    INT[integrations Google MQTT]
    TR[transfer M31]
  end
  ID --> TN
  TN --> ACC
  TN --> OPS
  PAY --> BILL
  BILL --> ACCT
  OPS --> EST
  TN --> MKT
  GOV --> SIG
  TR --> TN
```

Mapa M# ↔ contexto: [blueprint-desenvolvimento.md](blueprint-desenvolvimento.md) · NFR: [mapa-contextos-nfr.md](mapa-contextos-nfr.md).

---

## 5. Módulos por onda (épica de ingeniería)

```mermaid
gantt
  title Roadmap documental / código E0–E6 (orden canónico)
  dateFormat YYYY-MM-DD
  axisFormat %b

  section E0 Fundação
  Auth RLS tenant API           :e0, 2026-01-01, 45d
  Contracts Zod web marketing   :e03, after e0, 30d

  section E1 Núcleo PH
  M3 portería M5 PQRS M6 comms  :e1, after e03, 60d
  M33 SAC slice M31 playbook    :e1x, after e03, 45d

  section E2 IoT e media
  M12 MQTT M20 indoor M37 obs   :e2, after e1, 60d

  section E3 Pagos
  M8 M9 Wompi residente         :e3, after e1, 45d

  section E4 Fiscal
  M13 DIAN M35 conciliación     :e4, after e3, 90d
  M32 rendición licitación      :e4b, after e3, 60d

  section E5 Campo e RRHH
  M11 OT M21 seguridad M39 ponto :e5, after e2, 90d
  M38 Google M36 firma          :e5b, after e4, 60d

  section E6 Soma
  M10 asambleas M27–30 marketplace :e6, after e4, 120d
  Apps nativas Capa B           :e6m, after e3, 120d
```

Tabela épica ↔ M#: [catalogo-modulos.md](../archive/2026-12/programa/catalogo-modulos.md) · debate CTO R6.

**Código hoje (E0):** Elysia, tenant guard, scaffold Better Auth — [acta-gate-4](../archive/2026-12/programa/acta-gate-4-e0-codigo.md).

---

## 6. Multi-tenant (decisão ADR-001)

```mermaid
sequenceDiagram
  participant C as Cliente web/app
  participant A as API Elysia
  participant BA as Better Auth
  participant P as PostgreSQL
  C->>A: Cookie session + X-Coproperty-Id
  A->>BA: getSession headers
  BA-->>A: user session
  A->>A: Validar membership coproperty
  A->>P: BEGIN SET LOCAL app.coproperty_id
  A->>P: Query dominio RLS
  P-->>A: Rows scoped
  A->>P: COMMIT
```

Ref: [ADR-001](adr/ADR-001-multi-tenant-rls.md), [blueprint-tenant-rls.md](blueprint-tenant-rls.md), [catalogo-padroes](../engineering/catalogo-padroes-gestiaph.md).

---

## 7. Mapa de integrações (blocos solução)

| Bloco | Módulos | ADR / doc | Gate GA |
| --- | --- | --- | --- |
| Pagos CO | M8, M9 | ADR-002, integracion-wompi | G-PAY |
| Facturación FE | M13 | ADR-003 | G-FISC |
| Acceso OEM | M3, M12, M39 | ADR-004, ADR-007 | G-HW-OEM |
| Firma electrónica | M10, M32, M36 | ADR-005 | G-LEGAL-ESIGN |
| Google | M38 | ADR-006 | G-GOOGLE-WORKSPACE |
| WhatsApp Baileys | M6, M19 | integracion-comunicaciones-whatsapp | ADR-010 |
| GestiaPH Sign | M36 | modulo-firma-electronica-nativa | ADR-005 (nativo) |
| Open banking | M35 futuro | GAP-14 doc only | — |

---

## 8. Repositório e pacotes (monorepo)

```mermaid
flowchart LR
  subgraph repo [GestiaPH]
    API[apps/api modules]
    WEB[apps/web Vite React]
    MKT[apps/marketing Astro]
    CTR[packages/contracts Zod]
    INF[infra/mqtt compose]
    DOC[docs programa product architecture]
  end
  CTR --> WEB
  CTR --> API
  WEB --> API
  MKT -.-> WEB
```

---

## 9. Índice navegável (desenho → detalhe)

| Tema | Documento |
| --- | --- |
| **CEO / orquestração** | [ceo-orquestracao.md](../archive/2026-12/programa/ceo-orquestracao.md) |
| **Produto soma CO** | [posicionamento-soma-competidores.md](../product/posicionamento-soma-competidores.md) |
| **GTM** | [gtm-es-co.md](../archive/2026-12/programa/gtm-es-co.md) |
| **Jornadas** | [jornadas-usuario.md](../archive/2026-12/programa/jornadas-usuario.md) |
| **Blueprint técnico** | [blueprint-desenvolvimento.md](blueprint-desenvolvimento.md) |
| **Patterns** | [catalogo-padroes-gestiaph.md](../engineering/catalogo-padroes-gestiaph.md) |
| **Gates red team** | [critico-consolidado.md](../archive/2026-12/programa/critico-consolidado.md) |
| **Onboarding / traspaso** | [playbook-onboarding-cliente.md](../implantacion/playbook-onboarding.md) |
| **Índice geral docs** | [docs/index.md](../index.md) |

---

## 10. Revisão contínua

1. Qualquer **novo M#** → catálogo + contexto em blueprint + gate se GA.
2. Mudança **stack** → stack-catalog + debate stacks / ADR.
3. **Crítico** actualiza gates; **SD/SA** actualizam §2–4 deste doc se a topologia mudar.
4. Antes release épica: checklist [catalogo-padroes](../engineering/catalogo-padroes-gestiaph.md) + teste G-TENANT.

**Próximo passo implementação (E0):** matriz [analise-oficial-bun-elysia-better-auth.md](../engineering/analise-oficial-bun-elysia-better-auth.md) §4 — auth mount, organization, contracts, scaffolds web/marketing.