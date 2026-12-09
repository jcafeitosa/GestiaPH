# M24 Proveedores (terceros, órdenes de compra, evaluación): spec técnica
Status: `spec-only` (sem implementação; só o handler de M43 existe em `apps/api/src/modules/procurement/`)

Gates:
- G-TENANT: abierto; bloqueia GA E1–E6 (`docs/programa/critico-consolidado.md:80`). Pré-requisito de qualquer tabela de vendors.
- G-FISC: en progreso (`critico-consolidado.md:31`) / abierto (`:86`); GA E4. Bloqueia facturas de proveedor que dependam de FE.
- Sem gate próprio para M24 em `critico-consolidado.md`. Catálogo (M24, E4 ext.) não lista gate.

Fontes:
- [modulo-proveedores-contratos.md](../../product/modulo-proveedores-contratos.md). Título interno: "Proveedores y compras (M16)" (l.1) e `status: draft` (l.144-147). Divergência com o catálogo (ver Estado real).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M24 (linha 61): Terceros, órdenes, facturas, evaluación; Web; P2; E4 ext.
- Relacionados: M26 (pólizas, [modulo-seguros-riesgos.md](../../product/modulo-seguros-riesgos.md)), M13, M22, M27, M30, M32; M43 para cotización ([modulo-portal-proveedor-cotizaciones.md](../../product/modulo-portal-proveedor-cotizaciones.md)); M48 para facturas ([modulo-ocr-facturas-proveedor-m48.md](../../product/modulo-ocr-facturas-proveedor-m48.md)).

## Escopo
Entra (spec): catálogo de proveedores (`Vendor`), contratos (`Contract`), órdenes de compra (`PurchaseOrder`), evaluación (`VendorEvaluation`), umbrales de aprobación en COP por `coproperty_id`.

Não entra nesta fase:
- Portal del proveedor (M43, separado).
- OCR de facturas (M48, separado).
- Pagos al proveedor (M13/M35).
- Pólizas (M26).

Público: administración y consejo (roles de aprobación de OC).
Shell: DB-B/DB-D não atribuídos a M24 em `catalogo-modulos.md`. Não invento.

## Atores e permissões
- Real: sem rota de M24. O único caminho de procurement é o handler público de M43 (`apps/api/src/modules/procurement/handlers.ts:4-22`).
- Planejado (`modulo-proveedores-contratos.md`): aprobación de OC por umbral en COP por `coproperty_id`; estados de OC `Borrador → Pendiente aprobación → Aprobada → En ejecución → Recibida → Cerrada | Anulada`. Roles não definidos no doc; não implementado.

## Capacidades (lista numerada, cada uma testável)
1. Planejado: CRUD de `Vendor` por `coproperty_id`, com datos de identificación y estado activo/inactivo.
2. Planejado: CRUD de `Contract` vinculado a `Vendor`, con vigencia y condiciones.
3. Planejado: `PurchaseOrder` con transición de estados `Borrador → Pendiente aprobación → Aprobada → En ejecución → Recibida → Cerrada | Anulada`.
4. Planejado: OC por encima del umbral en COP exige aprobación de consejo (`council_signature_required`, ver M44 y `packages/contracts/src/operations.ts:3-12`).
5. Planejado: `VendorEvaluation` con criterios y fecha de evaluación.
6. Planejado: alerta de vencimiento de contrato y de póliza del proveedor (vía M44).
7. Planejado: relación con M26 (pólizas del proveedor).
8. Planejado: `Vendor` activo sin póliza vigente marca alerta.

## Modelo de dados
- Real: sem tabela. `apps/api/src/db/schema.ts` só tem `managementCompanies` (l.11), `coproperties` (l.29), `memberships` (l.50) e auth. Migrations `apps/api/db/migrations/` (0000, 0001) não têm tabela de proveedores.
- Fixture: sem entidade. `apps/api/src/modules/domain/dev-fixtures.ts` tem apenas o `vendorBid` de M43 (l.298-303).
- Planejado (`modulo-proveedores-contratos.md`): `Vendor`, `Contract`, `PurchaseOrder`, `VendorEvaluation`. Sem tabela; sem schema.

## API e contratos
- Real: não implementado. Nenhuma rota `/v1/vendors`, `/v1/contracts`, `/v1/purchase-orders` em `apps/api/src/app.ts`.
- Contratos: não existe `packages/contracts/src/vendors.ts`.

## Integrações e eventos
- Planejado: M26 (pólizas), M13 (cuentas por pagar), M22, M27, M30, M32, M43 (cotizaciones), M48 (factura OCR → CxP borrador), M44 (vencimientos de contrato/póliza).
- Eventos: não implementados.

## Estado real no repo (evidência)
- `apps/api/src/modules/procurement/` contém apenas `handlers.ts:4-22` (M43, `GET` público de bid). Não há M24.
- `docs/product/modulo-proveedores-contratos.md:1` declara "Proveedores y compras (M16)". O catálogo (`catalogo-modulos.md`, linha 61) diz M24. O catálogo também atribui "Documentos y contratos" ao M16. Conflito de ID.
- Web: sem tela de proveedores (grep em `apps/web/src` sem resultado para "proveedor|vendor" além de M43).

## Critérios de aceite para desenvolvimento
1. Teste: `Vendor` sem `coproperty_id` é rechazado (400).
2. Teste: OC acima do umbral sin aprobación de consejo no pasa a `Aprobada`.
3. Teste: transición `Cerrada → Borrador` devuelve 409.
4. Teste: `Vendor` de una copropiedad no es visible desde otra (RLS, depende de G-TENANT).
5. Teste: `VendorEvaluation` no puede existir sin `Vendor` (FK).
6. Teste: monto de OC se guarda en COP con precisión entera (no float).

## Riscos e dependências
1. Conflito de ID M16/M24 entre doc e catálogo; corrigir antes de criar código.
2. Dependência de G-TENANT (RLS) para aislamiento por copropiedad.
3. Dependência de G-FISC para factura electrónica de proveedor.
4. Umbrales COP sem definição de valor: não inventar; a definir por Legal/CFO.
5. Dependência de M26 para cumprimiento de pólizas del proveedor.

## Fora de escopo nesta fase
- Portal proveedor (M43), OCR de facturas (M48), pagos (M13/M35), pólizas (M26), marketplace de profesionales (M27).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M24-1: reconciliar ID (M16 vs M24) y corregir el título del doc. Épica E0. Sin gate.
- M24-2: tablas `vendors`, `contracts`, `purchase_orders`, `vendor_evaluations` con RLS. Épica E4. Depende de G-TENANT.
- M24-3: máquina de estados de OC con umbral COP por `coproperty_id`. Épica E4. Depende de M24-2 y de definición de umbral (Legal/CFO).
- M24-4: alertas de contrato y póliza vía M44. Épica E5. Depende de M44 (G-OBLIGATIONS-CAL, doc cumplido) y M26.
- M24-5: evaluación de proveedor. Épica E4. Depende de M24-2.
- M24-6: integración con M48 (OCR → CxP). Épica E4. Depende de G-FISC.
