# M43 Portal proveedor (cotización y licitación): spec técnica
Status: `fixture` (uma rota pública de leitura com token fixo em memória; sem envio de propuesta)

Gates:
- G-VENDOR-PORTAL: `doc cumplido` (`docs/programa/critico-consolidado.md:48`); criterio GO: token + sobre cerrado + M32-B; bloqueia GA de extranet E4 (owner Legal + CFO). Status documental, não de implementação.
- G-TENANT: abierto; bloqueia GA E1–E6 (`critico-consolidado.md:80`). Token público e sobre cerrado dependem de RLS.
- Relacionado: G-ACCOUNTABILITY (M32, `critico-consolidado.md:72`); R43 (`critico-consolidado.md:181`): "Licitación sin portal proveedor" → Spec M43 + wireframes.

Fontes:
- [modulo-portal-proveedor-cotizaciones.md](../../product/modulo-portal-proveedor-cotizaciones.md): modelo, API roadmap (l.46-52), token 30 días, un solo uso, auditoría M34 (`vendor_bid.submitted`, `vendor_bid.opened`).
- [wireframes-texto-m43-portal-proveedor.md](../../programa/wireframes-texto-m43-portal-proveedor.md): W-M43-1 a W-M43-3.
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M43 (linha 79): Extranet cotización/licitación M32-B; Web público token; P2; E4 ext.; G-VENDOR-PORTAL.
- Relacionados: M24, M32, M34, M44.

## Escopo
Entra: leitura pública de convocatoria por token; envio de propuesta cerrada (sobre cerrado); apertura controlada por el consejo; auditoría de envío y apertura.

Não entra nesta fase:
- Envio de propuesta (está como stub: "Stub E1 — envío de propuesta en slice posterior.").
- Login de proveedor (acceso solo por token).
- Evaluación comparativa (M32-B, separado).

Público: proveedores externos sin cuenta (token de un solo uso).
Shell: web público token (catálogo). Ruta de front planejada `/proveedor/invitacion/:token` (doc).

## Atores e permissões
- Proveedor externo: acceso por token de 30 días, un solo uso (doc). RBAC: no aplica; el token es la credencial.
- Real: `GET /v1/public/vendor-bids/:token` sin auth (`apps/api/src/app.ts:174-175`).
- Planejado: `POST /v1/vendor-invitations` (consejo/admin) para emitir invitaciones (E4). Não implementado.
- Planejado: apertura de sobre solo por consejo; auditoría M34.

## Capacidades (lista numerada, cada uma testável)
1. `GET /v1/public/vendor-bids/:token` retorna la convocatoria si el token coincide con la fixture `demo-vendor-bid-token-a` (`dev-fixtures.ts:298-303`).
2. Token desconocido devuelve 404 (`procurement/handlers.ts:4-22`).
3. La respuesta incluye la nota de stub `_note: "Stub E1 — envío de propuesta en slice posterior."` (`handlers.ts`).
4. Planejado: token expira a los 30 días y solo es válido una vez.
5. Planejado: `POST /v1/vendor-invitations` emite el token.
6. Planejado: `POST /v1/public/vendor-bid/:token/submit` guarda propuesta cifrada hasta apertura (sobre cerrado).
7. Planejado: apertura registra `vendor_bid.opened` en M34; envío registra `vendor_bid.submitted`.
8. Planejado: propuesta no visible para otros proveedores ni para el portal antes de la apertura.

## Modelo de dados
- Real: sem tabela. Fixture em memória: `vendorBid` com token `demo-vendor-bid-token-a` (`apps/api/src/modules/domain/dev-fixtures.ts:298-303`).
- Planejado (doc): `VendorInvitation` (token, expiración, uso), `VendorBid` (propuesta, estado), `Opening` (apertura). Sem schema.

## API e contratos
- Real (`apps/api/src/app.ts:174-175`): `GET /v1/public/vendor-bids/:token` (plural).
- Doc (`modulo-portal-proveedor-cotizaciones.md`, l.46-52): `GET /v1/public/vendor-bid/:token` (singular); `POST /v1/vendor-invitations` (E4); `POST /v1/public/vendor-bid/:token/submit`.
- Contrato: não existe `packages/contracts/src/vendor-bids.ts`.

## Integrações e eventos
- Planejado: M34 (audit `vendor_bid.submitted`, `vendor_bid.opened`); M32-B (licitación); M24 (vendor). Sin implementación.
- Emails de invitación: no especificado en código.

## Estado real no repo (evidência)
- `apps/api/src/app.ts:174-175` (ruta pública).
- `apps/api/src/modules/procurement/handlers.ts:4-22` (handler con stub).
- `apps/api/src/modules/domain/dev-fixtures.ts:298-303` (fixture).
- Divergencia: singular (doc) vs plural (código) en la ruta.
- Web: sin ruta `/proveedor/invitacion/:token` en `apps/web/src/App.tsx` (grep sin resultado).
- Sin tabla, sin migración, sin `POST`.

## Critérios de aceite para desenvolvimento
1. Teste: token válido devuelve 200 con la convocatoria; token inválido devuelve 404.
2. Teste (nuevo): token usado dos veces devuelve 409 en el segundo `submit`.
3. Teste (nuevo): token con más de 30 días devuelve 401/410.
4. Teste (nuevo): propuesta no se lee antes de la apertura, ni por GET público ni por API admin sin rol de consejo.
5. Teste (nuevo): `vendor_bid.submitted` y `vendor_bid.opened` escriben en M34.
6. Teste (nuevo): el token no aparece en logs (PII/secreto).
7. Ningún test debe usar la fixture como prueba de persistencia.

## Riscos e dependências
1. Ruta singular/plural: un cliente que siga el doc falla con 404 contra el código.
2. Token fijo de fixture (`demo-vendor-bid-token-a`): no puede llegar a producción.
3. Sobre cerrado depende de cifrado y RLS (G-TENANT).
4. Dependencia de M34 para auditoría (G-OBS-DASHBOARD y G-COMPLIANCE-AUDIT en `critico-consolidado.md:54,79`).
5. Dependencia de G-LEGAL-ESIGN si la propuesta requiere firma (`critico-consolidado.md:50`).

## Fuera de escopo nesta fase
- Login de proveedor, evaluación comparativa (M32-B), pagos a proveedor, marketplace (M27).

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M43-1: corregir ruta singular/plural (decidir uno y alinear doc y código). Épica E0. Sin gate.
- M43-2: tabla `vendor_invitations` con token hasheado, expiración y uso único. Épica E4. Depende de G-TENANT.
- M43-3: `POST /v1/vendor-invitations` (admin). Épica E4. Depende de M43-2.
- M43-4: `POST /v1/public/vendor-bid/:token/submit` con sobre cerrado. Épica E4. Depende de M43-2 y G-VENDOR-PORTAL.
- M43-5: apertura por consejo y auditoría M34. Épica E4. Depende de G-COMPLIANCE-AUDIT.
- M43-6: UI `/proveedor/invitacion/:token` según W-M43-1 a W-M43-3. Épica E4. Depende de M43-4.
