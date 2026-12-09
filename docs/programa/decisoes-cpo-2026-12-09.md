# Decisões do CPO — 2026-12-09

Registro das decisões de produto tomadas pelo CPO (dono de produto) em 2026-12-09 sobre perguntas marcadas com dono CPO nas specs e nos docs de produto. Não substitui [decisoes-do-dono-2026-12-09.md](decisoes-do-dono-2026-12-09.md) e não altera decisões de CEO, CTO, CSO, CHRO ou asesor legal.

## Regras aplicadas

- **Precedência** (D-O3 do dono, [decisoes-do-dono…:28-38](decisoes-do-dono-2026-12-09.md)): decisão do dono > ADR `accepted` > dossiê datado > docs de produto. Onde um ADR aceito contradiz o produto, prevalece o ADR.
- **Status de cada item:**
  - `decidido (CPO)`: decisão de produto dentro do papel do CPO, com evidência.
  - `recomendação CPO`: o dono do item é outro (CEO, CTO, CSO, CHRO, COO ou asesor); a recomendação não fecha a pergunta.
  - `aberto`: pergunta exata sem resposta suficiente nas fontes.
  - `[PENDENTE-ASESOR]`: parecer jurídico. Só se lista a pergunta e as opções de produto; nenhuma opinião legal é dada aqui.
- Os caminhos de código citados são do estado atual do repo. Nenhum código foi alterado por este registro (ver seção 5).

## 1. Mapeamento P-* → roles (M2 D-5 e Q-1)

**DC-1 — Perfil P-* não é role.** Decisão: P-* descreve o tipo de relação do cliente (`modelo-departamentos-perfil-cliente.md:80-92`), não um papel de acesso. A autorização é por role em `memberships.roles[]` dentro de cada copropiedad (PK `user_id, coproperty_id`, `apps/api/src/db/schema.ts:135`; ADR-001 `:23`) e pela lista de roles de cada handler (M2 RN-6). Nenhum guard usa P-* diretamente.

Tabela de referência (roles típicos por perfil; o role efetivo é o da membership):

| Perfil | Vínculo (chave) | Roles típicos (dos 12 invitáveis) | Fonte | Nota |
| --- | --- | --- | --- | --- |
| P-ADM Empresa administradora | `management_company_id` | `director` (carteira, DB-A); `admin_ph` (por copropiedad gerida, DB-B); `accountant` (DPT-03/04) | `modelo-departamentos-perfil-cliente.md:84`; M14 §3 (L1/L2) | Corrige M2 RN-9 (`M2:76`): P-ADM tem dois roles, um de carteira e um por conjunto. |
| P-COP Copropiedad | `coproperty_id` | `admin_ph`; consejo (`presidente_consejo`, `consejero`, `tesorero_consejo`, `secretario_consejo`); `revisor_fiscal` (opcional) | `modelo…:85`; `playbook-onboarding-cliente.md:124,142`; `personas-consejo-roles-rbac.md:16-22` | **Rejeita** "P-COP → copropietario" (`M2:76`): copropietario é P-RES (`modelo…:88`). Conflitos de rótulo em docs de departamento: ver seção 6. |
| P-AUTO Autogestionado | `coproperty_id`, `management_mode = SELF` | Igual a P-COP | `blueprint-tenant-rls.md:12` | — |
| P-RES Residente / copropietario | `coproperty_id` + unidade (`unit_membership.role`) | `residente`; `copropietario` | `modelo…:88`; M1 `:80` | Duas roles distintas. Diferença de direitos: voto (M10), pagos (`debate-cpo.md:182`). Hoje o código trata as duas igual em `operations/handlers.ts:52-54,69,125-126,145-146,164-165` (seção 5). |
| P-CON Contador / revisor | `coproperty_id[]` | `accountant`; `revisor_fiscal` | `modelo…` (P-CON); M2 §3 | — |
| P-CAM Campo (portería, staff) | `coproperty_id` | `porteria`; `staff` | M12 matriz; `operations/handlers.ts:237` | Usuário de campo vinculado a uma copropiedad. |
| P-OTR Outros | variável | Combinação dos perfis acima, por membership | `modelo…` | Sem role próprio. |
| P-PLT Operador de plataforma | global | `platform_operator` (não invitável, `tenant.ts:9-10`) | `decisoes-do-dono…:54` | Matriz dos roles de plataforma (`support`, `finance`, `compliance`) é do dono (D-4) e não foi enviada. Não decidido aqui; código não muda. |
| P-CTR Constructora (temporal) | — | **Sem decisão** | — | Ver O-1. |

**Princípios de acesso (decididos):**

- **P1.** O role define a permissão; o perfil só orienta a atribuição. Não criar guard por perfil.
- **P2.** Consejo não concede direitos de unidade por si só. Um consejero que também é copropietario age como copropietario na própria unidade (`personas-consejo-roles-rbac.md:25`).
- **P3.** Voto é direito da unidade (copropietario habilitado), não do cargo. Isto é recomendação CPO para CEO: R-1.
- **P4.** `admin_ph` não substitui consejo em M10 (`personas-consejo-roles-rbac.md:37`).

**Acesso por role (referência M2 §3, `M2:48-56`; sem alteração):** `director` lê carteira (`finance/handlers.ts:24`; `operations/handlers.ts:388`); `admin_ph` gerencia o conjunto (`tenant/invitations.ts:34`; `directorio/handlers.ts:68`); `accountant` lê financeiro (`finance/handlers.ts:25`); consejo e `revisor_fiscal` leem painel de consejo (`council/handlers.ts:19-31`); `porteria` e `staff` operam (`operations/handlers.ts:237,303,321`); `residente` e `copropietario` acessam a própria unidade (M1 `:37`; M16 `:55`; M19 `:54`).

Status: **DC-1 decidido (CPO).** Corrige M2 RN-9 (`M2:76`): os mapeos "probables, no aceptados" passam a ser a tabela acima.

**DC-2 — Escopo de `director` e consejo no directorio (M1 Q-5, `M1-directorio.md:212`).** Decisão: `director` lê unidades, pessoas e coeficientes da carteira; `consejo` lê unidade, coeficiente e nome da própria copropiedad. Nenhum dos dois escreve. Dados de contato (e-mail, telefone) só `admin_ph`. Razão: mínimo necessário; `director` não gerencia unidades (M1 `:28-50`; M14 L1 "portfolio"). Efeito: a leitura para `director` e consejo já está implementada neste lote (`directorio/handlers.ts`, `readContext`, linhas 80-87); a escrita continua só `admin_ph` (`adminContext`, linha 68). Mudança de engenharia: seção 5. Retenção de dados pessoais de copropietarios e residentes (M1 Q-3) é `[PENDENTE-ASESOR]`.

Status: **DC-2 decidido (CPO)**, com ressalva de M1 Q-3.

## 2. Decisões de specs (CPO)

| ID | Pergunta | Decisão | Evidência | Status |
| --- | --- | --- | --- | --- |
| DC-3 | M14 D-18: personalização por arrastar e soltar além do layout por escopo | **Fora da v1.** Layout persistido por papel e escopo (M14 §1), sem editor livre. Reabrir só com demanda documentada de cliente. | M14 §14 "Fora do sistema" (`M14:338`); origem [INFERÊNCIA] (`M14:293`) | decidido (CPO) |
| DC-4 | M25 D-6: vínculo M21 ↔ M25 por `linked_id` ou cópia | **`linked_id`**, sem duplicar o caso. Já é a regra RN-13. | `M25:86` (RN-13); `M25:189` | decidido (CPO); SD confirma a modelagem, sem bloquear |
| DC-5 | M53 D-7 (parte CPO): conteúdo e periodicidade do painel do proprietário | **Conteúdo fechado:** estado de cada controle, contagem de alertas por tipologia, faixa de período e data da última revisão humana. **Sem** nome, **sem** valor de caso (RN-18). **Periodicidade:** fechamento mensal e atualização antes de assembleia (M10). [INFERÊNCIA CPO] na periodicidade. Tipologias do painel revisadas pelo CPO antes de publicar (D-KB-2). | `M53:225`; `M53:147` (RN-18); `M53:424` | decidido (CPO) na parte de produto. Texto de disclaimer (RN-19) e conteúdo jurídico: `[PENDENTE-ASESOR]` |
| DC-6 | M11 Q-6: PIN de staff (UX-D6) cumpre o modelo de sessão do ADR-001? | **PIN só como re-autenticação local (step-up) dentro de sessão ADR-001 já válida.** Não é login, não substitui cookie HTTP-only nem cria membership; troca de papel (portería ↔ staff) exige membership do papel. Razão: ADR-001 `accepted` prevalece sobre o produto (D-O3). | `ADR-001-multi-tenant-rls.md:23` (sessão, membership por copropiedad); `catalogo-modulos.md:129`; `modulo-apps-moviles-nativas.md:44` | decidido (CPO) na intenção de produto. **CTO** valida o mecanismo (M11 Q-6 permanece para CTO) |
| DC-7 | Gap D-G1: cobrança Wompi/PSE (M9) entra na fase CO antes de cartera (M8)? | **Não.** M8 leitura de cartera primeiro (demo P0); M9 pagamento depois, com conciliação. Razão: G-PAY `abierto` bloqueia match de cobrança. | `debate-cpo.md:323` (P0 "lectura M8"; P2 "M9–M14"); `M9:24`; `M35` (G-PAY) | decidido (CPO) |
| DC-8 | Gap D-G2: registro persistente de visita (M3) no primeiro release de portaria? | **Sim.** Sem persistência não há portería real. | `M3:3` (fixture em memória); `debate-cpo.md:323` (M3 em P0) | decidido (CPO) |
| DC-9 | Gap D-G7: conciliação (M35) com OFX/CSV no GA ou só MCP bancário? | **OFX/CSV no GA.** Adaptador MCP bancário (C1b, G-BANK-MCP) fica fora do GA. | `M35:33` (OFX/CSV reaproveitável); `M35:41-42` (C1 OFX/CSV; C1b MCP) | decidido (CPO) |
| DC-10 | Gap D-G8: pânico/SOS e rondas (M21/M52) — persistência e runbook antes de GA? | **Sim.** Persistência e runbook são pré-requisito de GA. Runbook aprovado por CSO. | `M21:4` (incidentes só em memória) | decidido (CPO); aprovação do runbook: CSO |
| DC-11 | Gap D-G9: app Residente nativa no escopo CO? | **Sim.** App Residente nativa (residente e copropietario na mesma app). Superfície de app Campo (PWA ou nativa) continua em M4 D-1 com CEO. | `modulo-apps-moviles-nativas.md:17,27` | decidido (CPO); M5 Q-7 segue com CEO (ver R-6) |
| DC-12 | Gap D-G11: "Presupuesto" — criar spec ou sair da narrativa? | **Sem spec nesta onda; não vender como capacidade** até spec aprovada. Narrativa de venda é do CEO; CPO informa. | `docs/product/revisao-concorrentes/cobertura-interna.md:90,118` (citado no gap) | decidido (CPO); narrativa: CEO |
| DC-13 | Gap D-G12: tabela de vendors e estados em M11 ou M24? | **Vendors só em M24.** M11 referencia `vendor_id` (`M11:147`). Resolução do ID duplicado (M11 D-5) não foi revisada aqui. | `M11:147` | decidido (CPO) na propriedade; ID duplicado: **aberto** (ver O-4) |
| DC-14 | Gap D-G13: seguros (M26) no escopo CO? | **Sim.** M26 entra no escopo CO (pacote `CO`, cadastro e renovações). Atribuição de shell (M26 Q-6): recomendação R-5. | `M26:5`; DPT-13 em `modelo…` | decidido (CPO); shell: R-5 |

## 3. Recomendações CPO a donos de outra área (não fecham a pergunta)

| ID | Item (dono) | Recomendação CPO | Pergunta exata ao dono |
| --- | --- | --- | --- |
| R-1 | M10 D-3 (CEO); M46 D-1 (CEO + CPO) | Voto por unidade, não por cargo (P3). Secretario de consejo sem copropiedad não vota; com copropiedad vota na própria unidade. Matriz M10 `:44-60` ajustada. | "¿El voto en asamblea es derecho de la unidad del copropietario habilitado (con independencia del cargo en consejo)?" |
| R-2 | M28 Q-8 (CEO + CPO) | Ambos: `admin_ph` e `presidente_consejo` enviam intenção (matriz já prevê, `M28:68-69`). | "¿Envían intención `admin_ph` y `presidente_consejo`?" |
| R-3 | M15 D-1 (CEO); gap D-G3 (CPO) | Citofonía fase 1 = aviso (sem VoIP no app). M15 é `spec-only` e `bloqueado`. | "¿Citofonía fase 1 es solo aviso o incluye VoIP en la app?" |
| R-4 | M10 D-10 (CEO); gap D-G5 (CPO + CEO) | Escopo mínimo de GA = itens "Entra" de M10 §1, sem expansão. Risco legal é do CEO (G-LEGAL-ASM). | "¿Se aprueba el escopo mínimo de asamblea (quórum, votación, acta) para GA?" |
| R-5 | M26 Q-6 (CEO + CPO) | Shell DB-B (`/admin`, `admin_ph`). Sem shell de residente em v1. | "¿M26 se atribuye a shell DB-B (`admin_ph`)?" |
| R-6 | M5 Q-7 (CPO + CEO); M4 D-1 (CEO + CPO) | M5: residente nativo (DC-11). M4: decidir superfície Campo antes de E5. | "¿Campo es App nativa o PWA para M4 y M3 (`catalogo-modulos.md:29,34`)?" |
| R-7 | M5 Q-9 (CPO + CEO); M5 D-10 (CEO + CPO) | `type_code` desconhecido: rechazo explícito (422) com opção "otro" na UI. Não cair em `PQRS-PET` em silêncio (`routing.ts:17-20`). | "¿`type_code` desconocido se rechaza con 422 o cae en `PQRS-PET`?" |
| R-8 | M4 D-13 (CEO + CPO) | OCR de guías fora do escopo até decisão (texto atual não tem fonte). | "¿El OCR de guías entra en escopo o queda fuera?" |

## 4. Itens abertos (sem decisão CPO nesta rodada)

**Aberto — pergunta exata e dono:**

| ID | Pergunta exata | Dono |
| --- | --- | --- |
| O-1 | "¿P-CTR (constructora, temporal) recibe un rol de los 12 con vigencia, o un rol nuevo?" | CPO + CEO |
| O-2 | "¿El coordinador de RH de la administradora necesita rol propio (`hr_coordinator`, fuera de los 12) o usa `director` con alcance RH?" (ver seção 6) | CPO + CHRO |
| O-3 | "¿Staff opera sin conexión en App Campo (M11 Q-5)?" | CTO + CPO |
| O-4 | "¿Cuál es la resolución del ID duplicado de M11 D-5 (`M11:270`)?" | SD / CPO |
| O-5 | "¿Qué duración de apertura remota (segundos) y valor por defecto (M12 Q-6)?" | CPO + CTO |
| O-6 | "¿Cuál es la duración por defecto de una autorización de visita (M3 Q-8)?" | CEO + CPO |
| O-7 | "¿Qué forma de acceso tiene el profesional: cuenta propia con role `professional` o invitación vía M24 (M27 Q-6)?" | CTO + CPO |
| O-8 | "¿Cuál es la lista final de categorías escalonables a L0 y sus rótulos es-CO (M33 Q-7)?" | CPO + COO |
| O-9 | "¿Qué formato de exportación e importación tienen Siigo y Helisa, según la muestra oficial del proveedor (M47 Q-1)?" | CPO + contador parceiro |
| O-10 | "¿Cuál es el documento de producto completo de M45 (hoy stub `draft`) (M45 Q-5)?" | CPO |
| O-11 | "¿Cuál es la política de prioridad pânico/visita en el panel de portería (M52 D-24)?" | CEO + CPO + CSO |
| O-12 | "¿Cuál es la matriz de permisos de los roles de plataforma `support`, `finance`, `compliance` (D-4)?" | Dono (`decisoes-do-dono…:54`) |

**Co-donos sem resposta CPO nesta rodada** (pergunta exata = texto do item na spec; ver linha citada):

- CEO + CPO: M9 D-6 (`M9:289`), M9 D-10 (`M9:293`); M4 D-10 (`M4:225`); M3 D-5 (`M3:267`); M5 D-1, D-2, D-3 (`M5:217-219`); M5 D-10 (`M5:226`); M11 D-12 (`M11:277`, CEO + CPO); M14 D-17, D-19 (`M14:292,294`); M25 Q-8 (`M25:240`); M38 D-10, D-14 (`M38:193,197`); M4 D-13 (`M4:228`); M28 Q-8 (R-2).
- CPO + CTO: M22 D-3 (`M22:234`, CEO pendente); M27 Q-6 (O-7).
- CEO + CSO + CPO: M52 D-24, D-32 (`M52:605,613`).
- Outros donos (CEO sem CPO na linha, para referência): M10 D-8 (`M10:269`), D-10 (`M10:271`); M20 D-1, D-2 (`M20:259-260`); M29 D-1 (`M29:318`); M4 D-1 (`M4:216`).

## 5. Mudanças de código para engenharia (não editadas)

Nada aqui exige mudança de código para registrar a decisão. Mudanças dependem das decisões acima:

- `apps/api/src/modules/directorio/handlers.ts`: leitura de `director` e consejo implementada neste lote (`readContext`, linhas 80-87; DC-2). Escrita continua só `admin_ph` (`adminContext`, linha 68). Campos de contato fora da leitura do consejo e do `director`.
- `apps/api/src/modules/operations/handlers.ts:52-54,69,125-126,145-146,164-165`: `residente` e `copropietario` hoje tratados igual. Distinção de voto (M10) e pagamento é trabalho futuro; registrar como dívida, sem mudança agora.
- `apps/api/src/auth/roles.ts` e `packages/contracts/src/tenant.ts:11-24`: lista de 12 invitáveis não muda com esta rodada. `hr_coordinator`, `ops_coordinator`, `supervisor`, `maintenance_lead`, `purchasing`, `professional`, `legal_external` aparecem em docs e não existem em código; só entram com decisão (O-2, O-7).
- `apps/api/src/tenant/invitations.ts:34`: convite só `admin_ph` (sem mudança).
- `contracts-parity.test.ts`: manter paridade de `INVITABLE_ROLES` quando algum role for adicionado.

## 6. Conflitos de documentação a corrigir pelos donos

- P-COP com definições divergentes: `departamento-rh-recursos-humanos.md:18,140` (coordenador RH de portfólio); `departamento-direccion-gerencia.md:10` (gerência do conjunto); `departamento-operaciones-porteria.md:10` (admin operativo). Canônico: copropiedad (`modelo…:85`). Correção de rótulo: dono CHRO e CPO; ver O-2.
- `debate-chro.md:81` e `debate-chro-detalle-es-co.md:93`: ambiguidade director × RH. Mesma correção.
- M2 RN-9 (`M2:76`): substituir pela tabela DC-1 (dono CPO; feito por este registro com ponteiro em M2).

## 7. [PENDENTE-ASESOR] (não decidido aqui)

Lista de perguntas, sem parecer:

- M1 Q-3 (retenção de dados de copropietarios e residentes); M1 Q-9 (residência e cross-border).
- M2 Q-3 (retenção de logs de acesso e sessão).
- M4 Q-3 (texto de autorização para foto em portaria; G-DPA-BIO).
- M10 Q-7 (disclaimers de validade e consentimento para gravação).
- M12 D-9 e Q-2 (biometria OFF; avisos obrigatórios de portaria).
- M16 Q-3 (dictamen G-LEGAL-ASM para publicar atas).
- M17 Q-7 (estado de G-LEGAL-ASM).
- M25 Q-7 (manual de convivência: aprovação por acta de assembleia ou consejo).
- M34 Q-5 (copy de checklist "cumplido" sem certificação ISO).
- M46 Q-4 (consejero ver rascunho de acta: parte legal).
- M52 D-25 e D-26 (silêncio do residente; localização do residente, G-DPA-GEO-RES).
- M53 D-7 (texto do disclaimer RN-19; conteúdo jurídico).
- Itens fora desta rodada: Q-2 coeficiente, prazos PQRS, WhatsApp ToS, Gmail DPA, ADR-023 Computer Use (G-CU-LEGAL), G-DPA-BIO.

## 8. Arquivos alterados por esta rodada

- Novo: este arquivo.
- Ponteiros mínimos em 12 specs de `docs/specs/modulos/`: `M1-directorio.md` (212), `M2-acceso-roles.md` (76, 203, 220, 245), `M5-pqrs.md` (251), `M10-asambleas.md` (264), `M11-mantenimiento.md` (307), `M14-dashboards.md` (293), `M25-convivencia.md` (219), `M26-seguros.md` (235), `M28-directorio-administradoras.md` (301), `M45-tesoreria-consejo.md` (205), `M46-secretaria-asamblea.md` (235), `M53-anti-fraude.md` (445).
- Não tocado: `docs/programa/decisoes-do-dono-2026-12-09.md`; código.
