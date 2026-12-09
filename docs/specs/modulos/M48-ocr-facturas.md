# M48 OCR de facturas de proveedor (ingesta → CxP borrador): spec técnica
Status: `spec-only` (sem implementação)

Gates:
- GAP-C10: checklist de competencia; `G-COVERAGE` marca "GAP-C10 checklist" como `cumplido doc` (`docs/programa/critico-consolidado.md:39`). Bloqueia GA de M48 do ponto de vista de paridad documental, não técnica.
- G-FISC: en progreso (`critico-consolidado.md:31`) / abierto (`:86`); GA E4. Bloqueia o caminho de factura electrónica (RADIAN) do qual M48 depende (ver `docs/engineering/dian-radian-recepcion-fe.md`).
- GAP-12: referenciado no doc M48 como dependência de recepción FE; sem linha própria em `critico-consolidado.md`.

Fontes:
- [modulo-ocr-facturas-proveedor-m48.md](../../product/modulo-ocr-facturas-proveedor-m48.md): `status: draft`, `gap: GAP-C10`; 11 linhas.
- [dian-radian-recepcion-fe.md](../../engineering/dian-radian-recepcion-fe.md): recepción FE (dependência declarada).
- [catalogo-modulos.md](../../programa/catalogo-modulos.md) Tabla maestra, M48 (linha 84): OCR facturas proveedor; Ingesta → CxP borrador; Web; P2; E4 ext.; GAP-C10.
- Relacionados: M24 (CxP), M13.

## Escopo
Entra (spec): ingesta de factura en PDF o imagen; extracción de campos; creación de borrador de cuenta por pagar (CxP) en M24 o M13; validación humana obligatoria antes de confirmar.

Não entra nesta fase:
- Aceptación automática sin humano (human-in-the-loop obligatorio).
- Recepción de FE vía RADIAN (depende de G-FISC).
- Pago de la factura (M13/M35).
- OCR de facturas sin partner aprobado (proveedor de OCR no decidido en el doc).

Público: administración y contabilidad.
Shell: Web (catálogo). DB-B/DB-D não atribuídos a M48.

## Atores e permissões
- Real: não há rota de M48.
- Planejado: administración/contabilidad sube y valida; consejo o revisor fiscal visualiza. Roles no definidos en el doc. No implementado.

## Capacidades (lista numerada, cada uma testável)
1. Planejado: aceptar PDF e imagen (JPG/PNG) como ingesta.
2. Planejado: extraer NIT del emisor, número de factura, fecha, total, IVA e ítems.
3. Planejado: crear borrador de CxP con estado `draft`, nunca confirmado automáticamente.
4. Planejado: campos de baja confianza marcados para revisión humana.
5. Planejado: confirmación exige acción humana y deja registro de quién validó.
6. Planejado: duplicado de factura (mismo NIT + número) se detecta y no crea segundo borrador.
7. Planejado: factura sin NIT válido se rechaza con motivo.

## Modelo de dados
- Real: sem tabela. `apps/api/src/db/schema.ts` sem entidad de factura.
- Fixture: nenhuma.
- Planejado (doc): `SupplierInvoiceIngest` (archivo, hash, estado), `Draft CxP` en M24/M13. Sem schema.

## API e contratos
- Não implementado. Nenhuma rota de ingesta em `apps/api/src/app.ts`.
- Contratos: não existe `packages/contracts/src/invoices.ts`.

## Integrações e eventos
- Planejado: M24 (vendor) y M13 (CxP); RADIAN (`docs/engineering/dian-radian-recepcion-fe.md`); M34 (audit de validación).
- Proveedor de OCR: no definido en el doc. No invento.

## Estado real no repo (evidência)
- Sem código. Grep em `apps/api/src` y `apps/web/src` por "ocr|factura|invoice|cxp": sin resultado de implementación.
- Doc M48 `status: draft` con 11 líneas; sin modelo de datos ni API.

## Critérios de aceite para desenvolvimento
1. Teste: factura sin NIT válido devuelve error con motivo, sin crear borrador.
2. Teste: segunda ingesta del mismo NIT + número devuelve 409 y no crea borrador.
3. Teste: ningún borrador pasa a `confirmed` sin acción humana registrada.
4. Teste: campo con baja confianza queda marcado `needs_review`.
5. Teste: auditoría registra usuario que validó (M34).
6. Teste: archivo ingerido se guarda con hash y no se modifica.

## Riscos e dependências
1. Dependência de G-FISC para RADIAN; sin FE no hay validación fiscal.
2. Decisión pendiente sobre proveedor de OCR (no definido en doc).
3. Riesgo de datos personales en facturas (NIT y nombre de persona natural): revisar con Legal.
4. Dependência de M24 para CxP y vendor.
5. Doc en `draft`; decisiones abiertas.

## Fuera de escopo nesta fase
- Aprobación automática, recepción RADIAN, pago de factura, OCR sin humano.

## Backlog (IDs `<ID>-<n>`, entregable, épica E0–E6, dependência de gate)
- M48-1: decidir proveedor de OCR y registrar ADR. Épica E0. Depende de G-IA para componentes de IA (`critico-consolidado.md:35`).
- M48-2: tabla `invoice_ingests` con hash y estado. Épica E4. Depende de G-TENANT.
- M48-3: extracción y borrador CxP con revisión humana. Épica E4. Depende de M24 y M48-2.
- M48-4: integración con RADIAN. Épica E4. Depende de G-FISC.
- M48-5: auditoría de validación en M34. Épica E4. Depende de G-COMPLIANCE-AUDIT.
