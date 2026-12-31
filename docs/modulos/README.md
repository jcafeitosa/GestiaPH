# GestiaPH — Índice único de módulos M1–M79

> **Fonte única de estado dos módulos.** Onde cada módulo mora (spec × API × contrato ×
> web) é o [registro de fronteiras](../specs/modulos/README.md); estado/completude é
> esta tabela — não duplicar em outro lugar. Quem muda estado/% de um módulo atualiza
> a linha aqui **no mesmo PR** (doc viva).
> **Base:** auditoria de módulos 2026-12-12 (snapshot da main até a migration 0105;
> head re-checado na publicação, migrations até 0108 — merges posteriores à auditoria
> estão anotados na coluna Spec e o % só muda com re-auditoria/evidência).
> **Assinatura:** C Arquiteto de Soluções + C System Designer (coordenação Lume).

Auditoria completa (snapshot imutável): [relatório-mestre + 5 grupos](auditoria-2026-12/README.md).

## Números crus

```
Módulos  ██████░░░░░░░░░░░░░░ 26% completude média · 0/78 completos
M1–M14   ████████░░░░░░░░░░░░ 39%   (SD)
M15–M30  ███░░░░░░░░░░░░░░░░░ 16%   (INT)
M31–M45  █████░░░░░░░░░░░░░░░ 26%   (SEG)
M46–M58  ██░░░░░░░░░░░░░░░░░░ 12%   (DB)
M59–M75  ████████░░░░░░░░░░░░ 41%   (ARQ)
```

- **78 módulos** (M1–M79, **sem M41** — lacuna deliberada, não reusar; próximo livre **M80**).
  Catálogo reconciliado em 2026-12-12 (verificação pedida por Julio): M76 SG-SST,
  M77 cumplimiento registral e M78 gestão ambiental (blueprint, catálogo final 77)
  e M79 ocupação/vínculos ganharam spec própria; M80 não é módulo — é o próximo
  ID livre (a cobrança integral é o M8 promovido, absorvendo M54/M58, sem ID novo).
- **0 completos.** Régua da auditoria: **39 parciais com código próprio na main ·
  10 só domínio/fundação (sem tabela/rota própria) · 29 planejados** (spec/proposta,
  zero código próprio).
- **Gargalo:** M74 notificações (WhatsApp/FCM/APNs zerados) bloqueia M6, M65, M71, M75.
  Apps nativas: zero código (bloqueia M15/M66/M74-push).
- Seed demo ausente na maioria dos módulos com tabela; §9/status defasado nas specs
  marcadas `defasada` (sincronização em curso na publicação da auditoria).

**Legenda de estado:** `parcial` = código próprio na main, escopo incompleto ·
`dominio` = regra pura testada/fundação de outro módulo, sem tabela/rota/tela própria ·
`planejado` = spec/proposta sem código próprio · `completo` = todos os itens do
[critério de módulo completo](#criterio-de-modulo-completo) (nenhum).
**Dono** = time C responsável (SD system designer · INT integrações/API · SEG segurança ·
DB banco de dados · ARQ arquiteto; DP design patterns e FDE transversais a todos).
Prioridades M59–M75 são proposta ARQ/SD da auditoria.

## Critério de módulo completo

<a id="criterio-de-modulo-completo"></a>

Um módulo vira `completo` só quando **todos** os itens abaixo estão verdes, com evidência
(`path:line`, link de teste ou de CI). Falta um item = o módulo continua `parcial`, `dominio`
ou `planejado`, mesmo com % alto. Este critério não altera os % da tabela: eles mudam só com
re-auditoria.

- [ ] **Spec `pronto`**: estado `pronto` no [padrão de spec](../specs/modulos/README.md)
  (debate de 15 papéis na seção 11, zero decisão pendente bloqueante). Fonte:
  `specs/modulos/README.md` (estados).
- [ ] **T- implementados e verdes**: cada `T-<n>` da seção de testes da spec tem teste no repo,
  passando no CI. Fonte: `specs/modulos/README.md` (item 10, testes).
- [ ] **Migration com RLS, regra C**: tabelas do módulo com RLS e policies `TO gestiaph_app`
  (owner e definer nascem `TO gestiaph_owner`). Nunca `TO public` em policy nova. Fonte:
  [ADR-001](../architecture/adr/ADR-001-multi-tenant-rls.md) (delta 2026-12-12, regra C) e
  migration `0108_fix_rls_policies_to_app_role`.
- [ ] **Contratos**: schemas Zod das rotas do módulo em `packages/contracts/src/`. Fonte:
  `specs/modulos/README.md` (contratos).
- [ ] **API sem 501**: nenhuma rota do módulo responde `501` (`not_implemented`). Fonte da
  lacuna atual, que já prova o critério: `apps/api/src/modules/documents/handlers.ts:433`
  (assinatura M16) e `apps/api/src/integrations/agents/handlers.ts:132` (OAuth de agentes).
- [ ] **Tela por perfil**: cada perfil da matriz [perfis-clientes](../archive/2026-12/programa/perfis-clientes-matriz.md)
  que usa o módulo tem tela própria em `apps/web/src/features/<contexto>` e teste de acesso por
  perfil (permitido e negado) verde. Fonte: `specs/modulos/README.md` (mapa de código, web).
- [ ] **Seed demo com login do papel**: para cada papel que usa o módulo há um login demo no
  mesmo tenant dos dados. Fonte: [seed-y-usuarios](../demo/seed-y-usuarios.md) (lacuna de
  conselho, diretor e revisor fiscal, em aberto).
- [ ] **Jornada do usuário**: o fluxo principal de cada história (`US-<n>`, com `Aceite:`
  verificável) da spec funciona de ponta a ponta com dados persistidos e permissões verificadas.
  Notificação entra só quando a spec a exige (`RN-<n>`). Evidência: teste E2E do fluxo.
  Fonte: `specs/modulos/README.md` (item 4, histórias e regras de negócio).
- [ ] **`docs:check` verde** no PR que muda o estado para `completo`.

**Como marcar:** quem muda o estado para `completo` atualiza a linha da tabela no mesmo PR,
com o link dos PRs de evidência de cada item. Sem a evidência, o estado não muda.


## M1–M14 — núcleo do condomínio (dono: SD)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| M1 | Directorio y onboarding | parcial | 70 | P0 | SD | [vigente](../specs/modulos/M1-directorio.md) |
| M2 | Acceso y roles | parcial | 75 | P0 | SD | [vigente](../specs/modulos/M2-acceso-roles.md) |
| M3 | Portería y acceso | parcial | 20 | P0 | SD | [defasada](../specs/modulos/M3-porteria.md) |
| M4 | Paquetería | parcial | 15 | P1 | SD | [defasada](../specs/modulos/M4-paqueteria.md) |
| M5 | PQRS | parcial | 45 | P0 | SD | [defasada](../specs/modulos/M5-pqrs.md) |
| M6 | Comunicaciones | parcial | 35 | P0 | SD | [vigente](../specs/modulos/M6-comunicaciones.md) |
| M7 | Reservas | parcial | 65 | P1 | SD | [defasada](../specs/modulos/M7-reservas.md) |
| M8 | Cartera | dominio | 18 | P0 | SD | [defasada (diz spec-only)](../specs/modulos/M8-cartera.md) |
| M9 | Pagos en línea | parcial | 40 | P0 | SD | [vigente](../specs/modulos/M9-pagos-en-linea.md) |
| M10 | Asambleas | dominio | 15 | P2 | SD | [defasada](../specs/modulos/M10-asambleas.md) |
| M11 | Mantenimiento | parcial | 45 | P1 | SD | [defasada](../specs/modulos/M11-mantenimiento.md) |
| M12 | IoT / MQTT | parcial | 35 | P1 | SD | [vigente](../specs/modulos/M12-iot-mqtt.md) |
| M13 | Fiscal/contabilidad/DIAN | dominio | 25 | P2 | SD | [defasada](../specs/modulos/M13-fiscal-contabilidad.md) |
| M14 | Dashboards ejecutivos | parcial | 40 | P0 | SD | [vigente](../specs/modulos/M14-dashboards.md) |
| ~~M41~~ | ~~lacuna deliberada — não usar~~ | — | — | — | — | — |

## M15–M30 — comunicação, governo e marketplace (dono: INT)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| M15 | Citofonía y VoIP | parcial | 45 | P2 | INT | [defasada (diz spec-only)](../specs/modulos/M15-citofonia-voip.md) |
| M16 | Documentos y contratos | parcial | 75 | P1 | INT | [defasada](../specs/modulos/M16-documentos-contratos.md) |
| M17 | Encuestas | parcial | 55 | P2 | INT | [defasada](../specs/modulos/M17-encuestas.md) |
| M18 | Mudanzas y censos | planejado | 0 | P2 | INT | [vigente (draft #243)](../specs/modulos/M18-mudanzas-censos.md) |
| M19 | IA y canales | planejado | 5 | P2 | INT | [vigente (draft #244)](../specs/modulos/M19-ia-canales.md) |
| M20 | Medios indoor | planejado | 0 | P2 | INT | [vigente](../specs/modulos/M20-medios-indoor.md) |
| M21 | Seguridad del conjunto | parcial | 35 | P1 | INT | [vigente](../specs/modulos/M21-seguridad-conjunto.md) |
| M22 | Gestión jurídica | planejado | 0 | P2 | INT | [vigente](../specs/modulos/M22-gestion-juridica.md) |
| M23 | Patrimonio y activos | planejado | 0 | P2 | INT | [vigente (draft #466)](../specs/modulos/M23-patrimonio.md) |
| M24 | Proveedores | dominio | 20 | P2 | INT | [defasada (diz spec-only)](../specs/modulos/M24-proveedores.md) |
| M25 | Convivencia y sanciones | planejado | 0 | P2 | INT | [vigente (draft #232)](../specs/modulos/M25-convivencia.md) |
| M26 | Seguros y riesgos | planejado | 0 | P2 | INT | [vigente (draft #467)](../specs/modulos/M26-seguros.md) |
| M27 | Vitrine de profissionais | parcial | 25 | P2 | INT | [defasada (sem backend)](../specs/modulos/M27-vitrine.md) |
| M28 | Administradoras licenciadas | planejado | 0 | P2 | INT | [vigente](../specs/modulos/M28-directorio-administradoras.md) |
| M29 | Publicidad (Ads) | planejado | 0 | P2 | INT | [vigente](../specs/modulos/M29-ads.md) |
| M30 | Catálogo de parceiros | planejado | 0 | P2 | INT | [vigente](../specs/modulos/M30-parceiros.md) |
| ~~M41~~ | ~~lacuna deliberada — não usar~~ | — | — | — | — | — |

## M31–M45 — governo, compliance e plataforma (dono: SEG; sem M41)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| M31 | Cambio de administradora | planejado | 8 | P2 | SEG | [bloqueada D-1…D-15](../specs/modulos/M31-cambio-administradora.md) |
| M32 | Rendición y licitaciones | parcial | 15 | P1 | SEG | [defasada (fixture)](../specs/modulos/M32-rendicion-licitaciones.md) |
| M33 | SAC multinivel | parcial | 20 | P2 | SEG | [defasada](../specs/modulos/M33-sac.md) |
| M34 | Compliance y auditoría | dominio | 25 | P0 | SEG | [defasada (diz spec-only)](../specs/modulos/M34-compliance.md) |
| M35 | Finanzas y conciliación | dominio | 22 | P1 | SEG | [defasada (fixture)](../specs/modulos/M35-finanzas-conciliacion.md) |
| M36 | Aprobaciones y firma | parcial | 55 | P0 | SEG | [vigente](../specs/modulos/M36-firma-aprobaciones.md) |
| M37 | Observabilidad dashboards | parcial | 30 | P1 | SEG | [defasada (diz spec-only)](../specs/modulos/M37-observabilidad.md) |
| M38 | Google Workspace | planejado | 5 | P2 | SEG | [vigente](../specs/modulos/M38-google-workspace.md) |
| M39 | Control de asistencia | parcial | 20 | P1 | SEG | [vigente](../specs/modulos/M39-asistencia.md) |
| M40 | Cliente de escritorio | planejado | 3 | P3 | SEG | [vigente](../specs/modulos/M40-escritorio.md) |
| ~~M41~~ | ~~lacuna deliberada — não usar~~ | — | — | — | — | — |
| M42 | Agent OS (GAOS) | parcial | 28 | P1 | SEG | [defasada (diz spec-only)](../specs/modulos/M42-agent-os.md) |
| M43 | Portal proveedor | parcial | 70 | P1 | SEG | [vigente](../specs/modulos/M43-portal-proveedor.md) |
| M44 | Calendario obligaciones | parcial | 40 | P2 | SEG | [vigente](../specs/modulos/M44-calendario-obligaciones.md) |
| M45 | Tesorería consejo/fondos | dominio | 18 | P2 | SEG | [defasada (diz spec-only)](../specs/modulos/M45-tesoreria-consejo.md) |

## M46–M58 — assembleia, ERP e receita de bem comum (dono: DB)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| ~~M41~~ | ~~lacuna deliberada — não usar~~ | — | — | — | — | — |
| M46 | Secretaría de asamblea | dominio | 15 | P2 | DB | [vigente, bloqueada](../specs/modulos/M46-secretaria-asamblea.md) |
| M47 | ERP Siigo/Helisa | planejado | 5 | P2 | DB | [vigente, bloqueada](../specs/modulos/M47-erp-siigo-helisa.md) |
| M48 | OCR facturas proveedor | planejado | 5 | P2 | DB | [vigente, bloqueada](../specs/modulos/M48-ocr-facturas.md) |
| M49 | Concesiones y autoservicio | planejado | 3 | P3 | DB | [provisória (D-R1/D-J)](../specs/modulos/M49-concesiones-autoservicio.md) |
| M50 | Infraestructura, energía y telecom | planejado | 3 | P3 | DB | [provisória (D-R1/D-J)](../specs/modulos/M50-infraestructura-energia-telecom.md) |
| M51 | Locación de espacios ociosos | planejado | 8 | P2 | DB | [provisória (D-R1/D-J)](../specs/modulos/M51-locacion-espacios-ociosos.md) |
| M52 | Equipo operativo y administrativo | parcial | 30 | P1 | DB | [parcial, código mergeado](../specs/modulos/M52-equipo-operativo.md) |
| M53 | Anti-fraude | parcial | 40 | P1 | DB | [parcial, núcleo real](../specs/modulos/M53-anti-fraude.md) |
| M54 | Cobranza Ley 2300 | dominio | 15 | P1 | DB | [proposta](../specs/propostas/M54-cobranza-ley-2300.md) |
| M55 | Pagos y conciliación Bre-B | dominio | 10 | P1 | DB | [proposta](../specs/propostas/M55-bre-b-pagos-conciliacion.md) |
| M56 | Parqueadero tarifado | planejado | 5 | P2 | DB | [proposta](../specs/propostas/M56-parqueadero-tarifado.md) |
| M57 | Actas asistidas por IA | planejado | 8 | P2 | DB | [proposta](../specs/propostas/M57-actas-asistidas-ia.md) |
| M58 | Score de morosidad | planejado | 3 | P3 | DB | [proposta pós-piloto](../specs/propostas/M58-score-morosidad.md) |

## M59–M75 — plataforma L0, eventos e propostas (dono: ARQ)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| ~~M41~~ | ~~lacuna deliberada — não usar~~ | — | — | — | — | — |
| M59 | Clientes L0 (contas) | parcial | 65 | P1 | ARQ | [defasada (diz spec-only)](../specs/modulos/M59-administracion-clientes-l0.md) |
| M60 | Billing SaaS L0 | parcial | 55 | P1 | ARQ | [defasada (diz spec-only)](../specs/modulos/M60-facturacion-saas-l0.md) |
| M61 | CRM vendas L0 | parcial | 70 | P1 | ARQ | [defasada (diz spec-only)](../specs/modulos/M61-ventas-crm-l0.md) |
| M62 | Onboarding cliente L0 | parcial | 80 | P1 | ARQ | [defasada (diz spec-only)](../specs/modulos/M62-onboarding-clientes-l0.md) |
| M63 | Operações L0 | parcial | 60 | P1 | ARQ | [defasada](../specs/modulos/M63-operaciones-plataforma-l0.md) |
| M64 | Barramento agentes | planejado | 15 | P2 | ARQ | [vigente, bloqueada D-1…D-8](../specs/modulos/M64-barramento-agentes.md) |
| M65 | LiveKit tempo real | parcial | 60 | P1 | ARQ | [defasada](../specs/modulos/M65-comunicacion-tiempo-real-livekit.md) |
| M66 | Sensores celular | planejado | 5 | P3 | ARQ | [proposta](../specs/propostas/M66-sensores-celular-residentes.md) |
| M67 | Tipologias/modelo espacial | parcial | 35 | P1 | ARQ | [proposta defasada, código mergeado](../specs/propostas/M67-tipologias-copropiedad-modelo-flexivel.md) |
| M68 | Sensores fixos | planejado | 5 | P3 | ARQ | [proposta](../specs/propostas/M68-catalogo-sensores-fijos.md) |
| M69 | Intranet residente | parcial | 40 | P2 | ARQ | [proposta, código mergeado](../specs/propostas/M69-intranet-residente.md) |
| M70 | Wi-Fi áreas comuns | parcial | 60 | P2 | ARQ | [proposta, código mergeado](../specs/propostas/M70-wifi-areas-comunes.md) |
| M71 | Vídeo edge Frigate/MediaMTX | parcial | 35 | P2 | ARQ | [proposta + ADR-031](../specs/propostas/M71-seguridad-video-frigate-mediamtx.md) |
| M72 | Trabalhadores por unidade | planejado | 5 | P2 | ARQ | [nova (stub honesto)](../specs/modulos/M72-trabajadores-por-unidad.md) |
| M73 | Eventos de domínio | parcial | 55 | P0 | ARQ | [nova (reverse-spec)](../specs/modulos/M73-eventos-dominio.md) |
| M74 | Notificaciones | parcial | 25 | P0 | ARQ | [nova — gargalo](../specs/modulos/M74-notificaciones.md) |
| M75 | Analytics visão 360 | parcial | 30 | P1 | ARQ | [proposta, núcleo mergeado (0103)](../specs/propostas/M75-vision-360-analytics-prediccion.md) |

## M76–M79 — módulos novos do blueprint e ocupação (specs 2026-12-12)

| ID | Módulo | Estado | % | Pri | Dono | Spec |
|---|---|---|---|---|---|---|
| M76 | SG-SST y seguridad laboral | planejado | 0 | P2 | SD | [nova](../specs/modulos/M76-sg-sst.md) |
| M77 | Cumplimiento registral y corporativo PH | planejado | 0 | P2 | SEG | [nova](../specs/modulos/M77-cumplimiento-registral.md) |
| M78 | Gestión ambiental y residuos | planejado | 0 | P3 | SD | [nova](../specs/modulos/M78-gestion-ambiental.md) |
| M79 | Ocupación y vínculos (propietarios/inquilinos) | planejado | 0 | P1 | SD | [nova, módulo novo decidido D25](../specs/modulos/M79-ocupacion-vinculos.md) |

**M79 é módulo novo decidido (D25, Julio 2026-12-13):** ocupação/vínculos
não expande M1+M18 — o gate G-M79-ENQUADRAMENTO/D-M79-1 está fechado e o
fechamento vive na spec + neste índice. M79 segue `planejado` · 0% · P1 ·
SD (não pronto): seguem abertos G-M79-LEGAL-CO, D-M79-REGISTRO e
D-M79-INTEGRACAO, e a migration segue sem slot.
M72 deixou de ser stub na mesma verificação: spec completa a partir dos desenhos
de funcionários/diaristas, com D20 como caso canônico.

## Decisões registradas que afetam os módulos

- **D6 (Julio, 2026-12-12) — WhatsApp via Baileys (M74):** não usar WhatsApp oficial;
  biblioteca não oficial Baileys, número da administradora/condomínio (nunca pessoal),
  opt-in por finalidade (Ley 2300/1581), ritmo conservador anti-ban, sessão
  persistida/monitorada com reconexão, fallback email/push e abstração de canal.
  Risco de banimento assumido. Ver ADR-010 e stack-catalog.
- **D19 (Julio, 2026-12-12) — Check-points QR/NFC via app (M21/M11):** QR é o padrão
  mais simples; NFC também vale; nos dois casos o colaborador escaneia **com o app da
  plataforma** (leitura fora do app não conta como prova de ronda), offline, PIN sem email.
- **D20 (Julio, 2026-12-12) — Só pagamentos do condomínio no app (M9/M27/M72):**
  apenas pagamentos do condomínio acontecem no app; serviço de terceiro nunca é
  pago pelo app — fica só o campo de dados de pagamento do trabalhador
  (Nequi, Daviplata, Bre-B, conta ou QR), o residente paga por fora, registra o
  comprovante e o trabalhador confirma. Marketplace classe residente reconcilia
  a monetização com esta regra (lead fee/assinatura, sem retenção nem pagamento
  protegido sobre valor de terceiro).
- **D21 (Julio, 2026-12-12) — SAC canal único (M33, fronteira M5/M6):** todos os
  contatos residente↔condomínio e condomínio↔administradora acontecem via SAC
  no app; todo contato iniciado pelo condomínio gera registro no SAC e todos os
  diálogos de voz são transcritos com o áudio vinculado (retenção Ley 1581).
- **D22 (Julio, 2026-12-13) — Comissão de insumo só fatura declarada
  (marketplace fornecedores/classe condomínio):** comissão de insumo só
  como fatura declarada plataforma→fornecedor, declarada ao consejo, nunca
  retenção/split sobre pagamento/CxP do condomínio e 0% sobre contrato
  recorrente; faixa 2–5% "a testar".
- **D23 (Julio, 2026-12-13) — Comissão como receita extra só B2B declarada
  (marketplace classe residente):** nunca comissão sobre serviço ao
  residente; classe residente sem comissão transacional — monetização por
  lead fee/assinatura fora do app, pagamento por fora com comprovante +
  confirmação (D20).
- **D24 (Julio, 2026-12-13) — Receita extra 100% ao FINV (M8/M45):** 100%
  do líquido da receita extra ao Fondo de inversión y mejoras, separado do
  fundo legal de imprevistos; divisão só com ata de assembleia. Multa de
  convivencia (→ FINV subconta `convivencia`) e juros de mora (→ operativo
  líquido do custo de cobrança) não são receita extra orçável.
- **D25 (Julio, 2026-12-13) — Ocupação é módulo novo M79:** fecha o gate
  G-M79-ENQUADRAMENTO/D-M79-1 (não expandir M1+M18). M79 segue planejado ·
  0% · P1 · SD, com G-M79-LEGAL-CO, D-M79-REGISTRO e D-M79-INTEGRACAO
  abertos e migration sem slot.
- **Catálogo reconciliado (esta publicação):** M59–M75 entram no
  [catálogo de módulos](../archive/2026-12/programa/catalogo-modulos.md); **M62 = onboarding L0**
  (o wizard espacial da M67 perde o alias M62); integrações de borda renomeadas
  **INT-EDGE** (antes INT-M25) e **INT-MQTT** (antes INT-M26) para não colidir com os
  módulos de domínio M25/M26.
- **Esteira invertida registrada:** M67/M69/M70/M71 (e núcleo M75) têm código mergeado
  sem debate de 15 papéis/`pronto` — marcados `proposta, código mergeado` até o debate;
  não fingir `pronto`.
- **Fronteiras pendentes de decisão:** M6×M69 (aviso oficial × intranet), M14×M75
  (KPI operativo × tendência/benchmark) — recomendação SD registrada na auditoria.

## Manutenção (regra para não apodrecer de novo)

- Quem muda estado/% de um módulo atualiza **esta linha no mesmo PR**.
- Frontmatter mínimo em cada spec: `modulo`, `estado`, `completude`, `dono`,
  `prioridade`; o docs-check valida índice × frontmatter.
- % só muda com evidência (tabela/rota/tela/seed/teste), nunca por otimismo de spec.
- Módulo novo: próximo ID livre **M80**; registrar fronteira no registro SD e estado
  aqui, no mesmo PR. M41 nunca é reusado.

