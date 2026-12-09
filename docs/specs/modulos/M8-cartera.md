# M8 Cartera: spec técnica
Status: `spec-only`. Não existe módulo de cartera no código. Única evidência de implementação é o webhook Wompi, que pertence a M9 (`apps/api/src/payments/wompi-routes.ts:108` tem `TODO(cartera)` sem persistência). A rota de cartera do conselho não existe; `apps/api/src/integrations/openbot/tools.ts:36` responde `note_es_co: "Stub E5: cartera M8 pendiente."`.

Gates:
- G-PAY: `en progreso` (`docs/programa/critico-consolidado.md:32`). Bloqueia GA de pagos E3/E4. Falta contrato/KYC piloto Wompi.
- G-LEGAL-COBRANZA: `en progreso` (`critico-consolidado.md:44`). Bloqueia GA do centro jurídico (M22/M8).
- G-TENANT: `en progreso` (`critico-consolidado.md:25`) e `abierto` nas tabelas 2026-12-08 e 2026-12-09 (L80, L109). Bloqueia GA E3 (mapa de épicas L151: E3 NO-GO).

Fontes:
- [../../product/modulo-pagos-residente.md](../../product/modulo-pagos-residente.md)
- [../../product/modulo-dashboard-asesoria-juridica-cobranza.md](../../product/modulo-dashboard-asesoria-juridica-cobranza.md)
- [../../engineering/integracion-wompi.md](../../engineering/integracion-wompi.md)
- [../../programa/catalogo-modulos.md](../../programa/catalogo-modulos.md) (Tabla maestra, M8, épica E3, UX-D7)

## Escopo
Entra: cuotas por unidad, estado de cuenta por residente y por unidad, aging de cartera (al día, mora, acuerdo, prejurídico, judicial), vista consolidada para administradora y consejo, lectura para `P1` e edición para `P2`.
Não entra nesta fase: cobrança judicial (M22), cobrança automática, scoring externo, reporte a centrales de riesgo.
Público: P-XXX de residente, admin PH, contador, administradora (DB-A/DB-B) conforme `catalogo-modulos.md`.

## Atores e permissões
- Residente: vê o próprio estado de conta (planejado; não implementado).
- Admin PH e contador: leitura e reversos com motivo obrigatório (planejado, conforme `modulo-pagos-residente.md`).
- Consejo (`tesorero_consejo`): `apps/api/src/auth/roles.ts:13` define o role; sem rota de cartera.
- RBAC real: não implementado para cartera. O único controle real é `requireTenantContext` nas rotas existentes (`apps/api/src/modules/finance/handlers.ts:14`).

## Capacidades
1. Listar cuotas por unidad com `period`, `amount_cop`, `due_date`, `status` (planejado).
2. Gerar estado de cuenta por unidad e por período (planejado).
3. Aplicar pagos a cuotas por orden de antigüedad, com `LedgerAllocation` (planejado).
4. Calcular aging por unidad y clasificar en `al_dia`, `mora`, `acuerdo`, `prejuridico`, `judicial` (planejado).
5. Registrar acuerdos de pago con cuotas y fecha (P2, planejado).
6. Exponer consolidado por copropiedad para administradora (planejado).
7. Cada reverso exige motivo obligatorio y deja auditoría (planejado).

## Modelo de dados
Não existe tabela de cartera. Em `apps/api/src/db/schema.ts` há só `managementCompanies` (L11), `coproperties` (L29) e `memberships` (L50). As migrations em `apps/api/db/migrations/` (`0000_better_auth_core.sql`, `0001_tenant_rls.sql`, `0001_tenant_rls_skeleton.sql`) não contêm tabelas de cobrança.
Entidades planejadas em `modulo-pagos-residente.md`: `BillingCharge`, `AccountStatement`, `LedgerAllocation`. Sem tabela: não implementado.

## API e contratos
- Não implementado: nenhuma rota de cartera em `apps/api/src/app.ts`.
- `packages/contracts/src/finance.ts:3-9` define só `monthCloseSchema`. Não há contrato de cartera.
- Stub de IA: `apps/api/src/integrations/openbot/tools.ts:33-37` devolve `delinquent_units: 0` fixo. Não é dado real e não deve ser tratado como produto pronto.

## Integrações e eventos
- Pagamentos entram por M9 (Wompi): `TODO(cartera)` em `apps/api/src/payments/wompi-routes.ts:108` marca o ponto onde o evento deve virar `PaymentIntent` + ledger.
- Evento planejado: `billing.charge.paid` e `billing.statement.updated` (sem evidência de emissão no código).
- Dependência de M13 (contabilidade) para o lado contábil da cartera: não implementado.

## Estado real no repo (evidência)
- `apps/api/src/payments/wompi-routes.ts:108`: `TODO(cartera): map envelope.data.transaction → PaymentIntent + ledger`. Confirmado.
- `apps/api/src/integrations/openbot/tools.ts:36`: stub de cartera.
- `apps/api/src/modules/finance/handlers.ts:31-48`: `month-close` lê snapshot de fixture; não é cartera.
- Sem busca de `ledger`, `charge` ou `statement` com persistência em `apps/api/src`.

## Critérios de aceite para desenvolvimento
- Teste: um pago aprovado (`transaction.status = APPROVED`) cria `LedgerAllocation` e reduz o saldo da cuota, sem duplicar em reenvio do mesmo `transaction.id`.
- Teste: reverso sem motivo é rejeitado com 400.
- Teste de isolamento: um residente de unidad A não lê estado de cuenta de unidad B (RLS por `coproperty_id`, G-TENANT).
- Teste de aging: cuota vencida hace 31 días aparece como `mora`; con acuerdo vigente, como `acuerdo`.
- Nenhum valor de cartera pode vir de fixture em produção.

## Riscos e dependências (máx 5)
1. Sem RLS real (G-TENANT aberto): vazamento entre copropiedades.
2. Depende de M9 persistir pagos; hoje o webhook não persiste nada.
3. G-PAY sem contrato Wompi/KYC piloto: pagos reais bloqueados.
4. G-LEGAL-COBRANZA: estados de cobranza e honorarios precisam texto aprovado antes de uso.
5. Ley 2300: franjas de contacto (L-V 7–19, sáb 8–15) são texto de doc de produto, não validade jurídica. Não usar como regra de código sem revisão legal.

## Fora de escopo nesta fase
Cobrança judicial (M22), scoring externo, reporte a centrales de riesgo, cobrança automática por WhatsApp (M8 P3 depende de comunicações ADR-020), integração contábil (M13).

## Backlog (IDs `<ID>-<n>`)
- M8-1: modelo `BillingCharge` e `AccountStatement` com RLS por `coproperty_id`. Épica E3. Depende de G-TENANT.
- M8-2: consumo de `PaymentIntent` desde M9 gerando `LedgerAllocation` idempotente. Épica E3. Depende de G-PAY.
- M8-3: rota de estado de cuenta residente (P1, leitura). Épica E3. Depende de G-TENANT.
- M8-4: aging y clasificación de estados de cobranza. Épica E3. Depende de G-LEGAL-COBRANZA para textos.
- M8-5: acuerdos de pago (P2). Épica E3. Depende de G-LEGAL-COBRANZA.
- M8-6: consolidado para administradora. Épica E3. Depende de G-TENANT.
