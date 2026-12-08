---
title: Módulo — Contabilidad DIAN + estados financieros NIIF (Colombia)
status: draft
locale_producto: es-CO
posicion: software_100_por_ciento_colombiano
---

# Contabilidad integrada, facturación DIAN y NIIF en un clic

> **Módulo fiscal completo (índice):** [modulo-fiscal-completo-dian.md](modulo-fiscal-completo-dian.md) · **Mapa DIAN:** [integracion-dian-mapa-completo.md](../engineering/integracion-dian-mapa-completo.md).

GestiaPH se posiciona como **software 100 % colombiano** para propiedad horizontal: **operación del conjunto + cartera + contabilidad + facturación electrónica DIAN + informes NIIF**, pensado para **empresas administradoras** y contadores que hoy usan ERP local (Helisa, SIPHO) más hojas de cálculo.

**Eje de valor:** un solo libro contable por copropiedad, alimentado por **recaudo (Wompi)**, **cartera**, **CxP**, **nómina/export** y **manual**; emisión **DIAN** alineada a ingresos; cierre de periodo y **paquete de asamblea** generado en un paso.

> **Cumplimiento legal:** facturación electrónica exige habilitación DIAN, resolución de numeración, **Proveedor Tecnológico** (o modelo acordado con asesoría tributaria) y políticas de conservación XML/CUFE. **NIIF** y formato de revelaciones deben validarse con **contador público / revisor fiscal** antes de marketing de “cumplimiento”. Este documento es diseño de producto, no opinión legal.

## Alcance por copropiedad (tenant)

Cada `coproperty_id` tiene:

| Submódulo | Función |
| --- | --- |
| **Plan de cuentas (PUC)** | Catálogo NIIF/PUC Colombia adaptable a PH (fondos, patrimonio, ingresos cuotas, CxC unidades, CxP proveedores, impuestos) |
| **Comprobantes** | Diario, ingreso, egreso, notas; borrador → contabilizado → anulación auditada |
| **Terceros** | Copropietarios/unidades como deudores; proveedores; empleados (pagos) |
| **Cartera ↔ contabilidad** | Cuota de administración causa ingreso + CxC; pago Wompi → recibo de caja automático |
| **Facturación DIAN** | Factura electrónica / documento soporte según tratamiento acordado para cuotas y otros conceptos |
| **Tesorería** | Bancos y medios de pago — conciliación rigurosa en **M35** (L0/L1/L2) |
| **Presupuesto** | Ordinario y extraordinario; ejecución vs real |
| **NIIF** | Estados financieros, notas, revelaciones PH |
| **Paquete asamblea** | PDF/HTML firmables: presentación + estados + notas + balance |

## Facturación electrónica DIAN

### Objetivo producto

- Emitir desde GestiaPH **factura electrónica de venta** (o esquema validado para **documento equivalente** de cuotas de administración) con **CUFE/CUDE**, XML UBL 2.1 según anexo vigente DIAN, y representación **PDF + QR**.
- Numeración según **resolución** por conjunto (prefijo, rango, vigencia).
- Estados: borrador → enviado DIAN → aceptado / rechazado → nota crédito si aplica.

### Integración técnica (diseño)

| Pieza | Descripción |
| --- | --- |
| **Certificado digital** | Firma XML (gestión segura: HSM/vault; nunca en repo) |
| **PT / API DIAN** | Envío, validación, consulta estado; cola de reintentos idempotente |
| **Anexo técnico** | Versionado: parser de cambios DIAN; pruebas en **habilitación** |
| **Eventos RADIAN** | Roadmap: recepción facturas proveedor, acuse (fase posterior si aplica) |

Referencias oficiales (consultar latest en [stack-catalog](../engineering/stack-catalog.md)): portal [DIAN factura electrónica](https://www.dian.gov.co/impuestos/factura-electronica), documentación técnica de habilitación.

### Relación con cobro residente ([Wompi](../engineering/integracion-wompi.md))

| Momento | Contabilidad | DIAN |
| --- | --- | --- |
| Causación cuota del periodo | Dr CxC unidad / Cr ingreso cuota administración | Factura electrónica (o política acordada) |
| Pago aprobado Wompi | Dr banco / Cr CxC | No segunda factura; actualizar estado cartera |
| Nota crédito / reverso | Comprobante inverso | Nota crédito electrónica si hubo factura |

## Estados financieros NIIF “en un clic”

### Salidas (por periodo cerrado)

1. **Estado de situación financiera** (balance general).
2. **Estado de resultados** (y/o integral si aplica).
3. **Estado de flujo de efectivo** (método indirecto típico en PH).
4. **Notas a los estados financieros** (plantillas PH: fondo de imprevistos, cartera morosa, proveedores, activos fijos zonas comunes, hechos posteriores).
5. **Indicadores** para consejo: mora, liquidez, ejecución presupuestal.

### Motor de cierre

- **Cierre contable** bloquea periodo; asientos de cierre/apertura configurables.
- **Un botón:** `Generar paquete NIIF + asamblea` → composición de informes desde saldos reales (no Excel manual).
- Comparativos: periodo actual vs anterior; variaciones %.

### Marco NIIF

- Por defecto orientación **NIIF para Pymes** donde aplique a copropiedades; permitir políticas contables por conjunto (depreciación áreas comunes, reconocimiento ingresos cuotas, provisión cartera incobrable).
- **Revelaciones** editables por contador antes de publicar (no sustituir juicio profesional).

## Paquete para asamblea de copropietarios

Un único flujo **“Presentación de asamblea”** (es-CO):

| Documento | Contenido |
| --- | --- |
| **Portada / resumen ejecutivo** | Nombre conjunto, periodo, mensaje administrador |
| **Informe de gestión** | PQRS, mantenimiento, mora, obras (datos GestiaPH operación) |
| **Estados financieros NIIF** | Balance, resultados, flujo |
| **Notas** | Anexo notas completas |
| **Balance firmado** | Hoja de balance con bloques de **firma** |
| **Anexos** | Presupuesto vs ejecución, cartera por edades, paz y salvo masivo (opcional) |

### Firmas

- Campos: **Representante legal** (administrador PH / empresa administradora), **Contador público**, **Revisor fiscal** (si obligatorio).
- Soporte: **M36** GestiaPH Sign nativo [ADR-005](../architecture/adr/ADR-005-firma-electronica-esign.md) (doble/triple/pleno).
- PDF final único o carpeta zip; publicación en portal copropietario y acta de asamblea vinculada ([módulo asambleas](mercado-inicial-colombia.md)).

## Roles

| Rol | Permisos |
| --- | --- |
| Contador | Plan cuentas, comprobantes, cierre, DIAN, NIIF, firmas contador |
| Administrador PH | Lectura informes, dispara paquete borrador, informe gestión |
| Revisor fiscal | Lectura + firma RF |
| Copropietario | Publicación aprobada en asamblea (solo versión “aprobada”) |

## Diferenciación vs mercado

| Competidor | GestiaPH |
| --- | --- |
| SIPHO / Helisa PH | Contabilidad fuerte pero UX operación/app residente más débil |
| Edifia / SmartPH | IA y operación; contabilidad/DIAN no es el núcleo |
| Integración solo Siigo | **Libro y DIAN nativos**; export opcional para migración |

## Arquitectura (resumen)

```text
Operación (PQRS, portería) ──┐
Wompi webhooks ────────────┼──► Libro contable (por copropiedad)
Cartera / CxP ─────────────┘           │
                                       ├──► DIAN (XML/CUFE)
                                       └──► NIIF + Paquete asamblea (PDF)
```

Persistencia: mismo PostgreSQL; tablas `journal_*`, `dian_invoice_*`, `financial_statement_run_*` con RLS.

## Fases de entrega

| Fase | Entregable |
| --- | --- |
| **C1** | PUC, comprobantes manuales, tesorería, vínculo cartera (sin DIAN) |
| **C2** | Habilitación DIAN sandbox → factura cuota administración en producción |
| **C3** | Cierre NIIF + estados en pantalla |
| **C4** | **Un clic** paquete asamblea + balance firmado + publicación |
| **C5** | Consolidado multi-conjunto administradora; **información exógena** (target paridad **SIPHO**: formatos **1001, 1003, 1005–1012, 2275, 2276** generados y validados en app); matrices **IVA, retención y ReteICA** preconfiguradas CO; [RADIAN recepción FE](../engineering/dian-radian-recepcion-fe.md) (GAP-12) + ingesta email/foto proveedor (paridad marketing SIPHO, spike U28) |

## Riesgos y dependencias

1. **Habilitación como emisor** por NIT del **conjunto** (o estructura que defina el contador).
2. **Cambios normativos DIAN** — equipo debe monitorear anexos.
3. **Responsabilidad profesional** — disclaimers: GestiaPH es herramienta; firmantes responsables del contenido.
4. **Alcance inicial** — no prometer todos los tipos de documento DIAN el día 1 (priorizar factura venta + nota crédito).

## Referencias internas

- [Debate CFO (6 rodadas)](../programa/debates/debate-cfo.md) — alcance GA fiscal, no promesas vinculantes
- [Facturación DIAN (ingeniería)](../engineering/dian-facturacion-electronica.md) · [ADR-003 estrategia DIAN](../architecture/adr/ADR-003-dian-strategy.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Tesorería caja menor (GAP-22)](modulo-tesoreria-caja-menor-fondos.md)
- [RADIAN recepción proveedor (GAP-12)](../engineering/dian-radian-recepcion-fe.md)
- [Firma actas/rendición M10/M32 (GAP-13)](integracion-firma-actas-rendicion-m10-m32.md)
- [Pagos residente / Wompi](modulo-pagos-residente.md) · [integracion-wompi.md](../engineering/integracion-wompi.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia](competencia-ph-colombia.md)

---

---
title: Módulo — Contabilidad DIAN + estados financieros NIIF (Colombia)
status: draft
locale_producto: es-CO
posicion: software_100_por_ciento_colombiano
---

# Contabilidad integrada, facturación DIAN y NIIF en un clic

GestiaPH se posiciona como **software 100 % colombiano** para propiedad horizontal: **operación del conjunto + cartera + contabilidad + facturación electrónica DIAN + informes NIIF**, pensado para **empresas administradoras** y contadores que hoy usan ERP local (Helisa, SIPHO) más hojas de cálculo.

**Eje de valor:** un solo libro contable por copropiedad, alimentado por **recaudo (Wompi)**, **cartera**, **CxP**, **nómina/export** y **manual**; emisión **DIAN** alineada a ingresos; cierre de periodo y **paquete de asamblea** generado en un paso.

> **Cumplimiento legal:** facturación electrónica exige habilitación DIAN, resolución de numeración, **Proveedor Tecnológico** (o modelo acordado con asesoría tributaria) y políticas de conservación XML/CUFE. **NIIF** y formato de revelaciones deben validarse con **contador público / revisor fiscal** antes de marketing de “cumplimiento”. Este documento es diseño de producto, no opinión legal.

## Alcance por copropiedad (tenant)

Cada `coproperty_id` tiene:

| Submódulo | Función |
| --- | --- |
| **Plan de cuentas (PUC)** | Catálogo NIIF/PUC Colombia adaptable a PH (fondos, patrimonio, ingresos cuotas, CxC unidades, CxP proveedores, impuestos) |
| **Comprobantes** | Diario, ingreso, egreso, notas; borrador → contabilizado → anulación auditada |
| **Terceros** | Copropietarios/unidades como deudores; proveedores; empleados (pagos) |
| **Cartera ↔ contabilidad** | Cuota de administración causa ingreso + CxC; pago Wompi → recibo de caja automático |
| **Facturación DIAN** | Factura electrónica / documento soporte según tratamiento acordado para cuotas y otros conceptos |
| **Tesorería** | Bancos, conciliación, medios de pago |
| **Presupuesto** | Ordinario y extraordinario; ejecución vs real |
| **NIIF** | Estados financieros, notas, revelaciones PH |
| **Paquete asamblea** | PDF/HTML firmables: presentación + estados + notas + balance |

## Facturación electrónica DIAN

### Objetivo producto

- Emitir desde GestiaPH **factura electrónica de venta** (o esquema validado para **documento equivalente** de cuotas de administración) con **CUFE/CUDE**, XML UBL 2.1 según anexo vigente DIAN, y representación **PDF + QR**.
- Numeración según **resolución** por conjunto (prefijo, rango, vigencia).
- Estados: borrador → enviado DIAN → aceptado / rechazado → nota crédito si aplica.

### Integración técnica (diseño)

| Pieza | Descripción |
| --- | --- |
| **Certificado digital** | Firma XML (gestión segura: HSM/vault; nunca en repo) |
| **PT / API DIAN** | Envío, validación, consulta estado; cola de reintentos idempotente |
| **Anexo técnico** | Versionado: parser de cambios DIAN; pruebas en **habilitación** |
| **Eventos RADIAN** | Roadmap: recepción facturas proveedor, acuse (fase posterior si aplica) |

Referencias oficiales (consultar latest en [stack-catalog](../engineering/stack-catalog.md)): portal [DIAN factura electrónica](https://www.dian.gov.co/impuestos/factura-electronica), documentación técnica de habilitación.

### Relación con cobro residente ([Wompi](../engineering/integracion-wompi.md))

| Momento | Contabilidad | DIAN |
| --- | --- | --- |
| Causación cuota del periodo | Dr CxC unidad / Cr ingreso cuota administración | Factura electrónica (o política acordada) |
| Pago aprobado Wompi | Dr banco / Cr CxC | No segunda factura; actualizar estado cartera |
| Nota crédito / reverso | Comprobante inverso | Nota crédito electrónica si hubo factura |

## Estados financieros NIIF “en un clic”

### Salidas (por periodo cerrado)

1. **Estado de situación financiera** (balance general).
2. **Estado de resultados** (y/o integral si aplica).
3. **Estado de flujo de efectivo** (método indirecto típico en PH).
4. **Notas a los estados financieros** (plantillas PH: fondo de imprevistos, cartera morosa, proveedores, activos fijos zonas comunes, hechos posteriores).
5. **Indicadores** para consejo: mora, liquidez, ejecución presupuestal.

### Motor de cierre

- **Cierre contable** bloquea periodo; asientos de cierre/apertura configurables.
- **Un botón:** `Generar paquete NIIF + asamblea` → composición de informes desde saldos reales (no Excel manual).
- Comparativos: periodo actual vs anterior; variaciones %.

### Marco NIIF

- Por defecto orientación **NIIF para Pymes** donde aplique a copropiedades; permitir políticas contables por conjunto (depreciación áreas comunes, reconocimiento ingresos cuotas, provisión cartera incobrable).
- **Revelaciones** editables por contador antes de publicar (no sustituir juicio profesional).

## Paquete para asamblea de copropietarios

Un único flujo **“Presentación de asamblea”** (es-CO):

| Documento | Contenido |
| --- | --- |
| **Portada / resumen ejecutivo** | Nombre conjunto, periodo, mensaje administrador |
| **Informe de gestión** | PQRS, mantenimiento, mora, obras (datos GestiaPH operación) |
| **Estados financieros NIIF** | Balance, resultados, flujo |
| **Notas** | Anexo notas completas |
| **Balance firmado** | Hoja de balance con bloques de **firma** |
| **Anexos** | Presupuesto vs ejecución, cartera por edades, paz y salvo masivo (opcional) |

### Firmas

- Campos: **Representante legal** (administrador PH / empresa administradora), **Contador público**, **Revisor fiscal** (si obligatorio).
- Soporte: firma dibujada + metadatos; roadmap **firma electrónica** integrada (proveedor CO) con timestamp y hash del PDF.
- PDF final único o carpeta zip; publicación en portal copropietario y acta de asamblea vinculada ([módulo asambleas](mercado-inicial-colombia.md)).

## Roles

| Rol | Permisos |
| --- | --- |
| Contador | Plan cuentas, comprobantes, cierre, DIAN, NIIF, firmas contador |
| Administrador PH | Lectura informes, dispara paquete borrador, informe gestión |
| Revisor fiscal | Lectura + firma RF |
| Copropietario | Publicación aprobada en asamblea (solo versión “aprobada”) |

## Diferenciación vs mercado

| Competidor | GestiaPH |
| --- | --- |
| SIPHO / Helisa PH | Contabilidad fuerte pero UX operación/app residente más débil |
| Edifia / SmartPH | IA y operación; contabilidad/DIAN no es el núcleo |
| Integración solo Siigo | **Libro y DIAN nativos**; export opcional para migración |

## Arquitectura (resumen)

```text
Operación (PQRS, portería) ──┐
Wompi webhooks ────────────┼──► Libro contable (por copropiedad)
Cartera / CxP ─────────────┘           │
                                       ├──► DIAN (XML/CUFE)
                                       └──► NIIF + Paquete asamblea (PDF)
```

Persistencia: mismo PostgreSQL; tablas `journal_*`, `dian_invoice_*`, `financial_statement_run_*` con RLS.

## Fases de entrega

| Fase | Entregable |
| --- | --- |
| **C1** | PUC, comprobantes manuales, tesorería, vínculo cartera (sin DIAN) |
| **C2** | Habilitación DIAN sandbox → factura cuota administración en producción |
| **C3** | Cierre NIIF + estados en pantalla |
| **C4** | **Un clic** paquete asamblea + balance firmado + publicación |
| **C5** | Consolidado multi-conjunto administradora; exógena; RADIAN recepción |

## Riesgos y dependencias

1. **Habilitación como emisor** por NIT del **conjunto** (o estructura que defina el contador).
2. **Cambios normativos DIAN** — equipo debe monitorear anexos.
3. **Responsabilidad profesional** — disclaimers: GestiaPH es herramienta; firmantes responsables del contenido.
4. **Alcance inicial** — no prometer todos los tipos de documento DIAN el día 1 (priorizar factura venta + nota crédito).

## Referencias internas

- [Debate CFO (6 rodadas)](../programa/debates/debate-cfo.md) — alcance GA fiscal, no promesas vinculantes
- [Facturación DIAN (ingeniería)](../engineering/dian-facturacion-electronica.md) · [ADR-003 estrategia DIAN](../architecture/adr/ADR-003-dian-strategy.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Pagos residente / Wompi](modulo-pagos-residente.md) · [integracion-wompi.md](../engineering/integracion-wompi.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia](competencia-ph-colombia.md)

---

---
title: Módulo — Contabilidad DIAN + estados financieros NIIF (Colombia)
status: draft
locale_producto: es-CO
posicion: software_100_por_ciento_colombiano
---

# Contabilidad integrada, facturación DIAN y NIIF en un clic

GestiaPH se posiciona como **software 100 % colombiano** para propiedad horizontal: **operación del conjunto + cartera + contabilidad + facturación electrónica DIAN + informes NIIF**, pensado para **empresas administradoras** y contadores que hoy usan ERP local (Helisa, SIPHO) más hojas de cálculo.

**Eje de valor:** un solo libro contable por copropiedad, alimentado por **recaudo (Wompi)**, **cartera**, **CxP**, **nómina/export** y **manual**; emisión **DIAN** alineada a ingresos; cierre de periodo y **paquete de asamblea** generado en un paso.

> **Cumplimiento legal:** facturación electrónica exige habilitación DIAN, resolución de numeración, **Proveedor Tecnológico** (o modelo acordado con asesoría tributaria) y políticas de conservación XML/CUFE. **NIIF** y formato de revelaciones deben validarse con **contador público / revisor fiscal** antes de marketing de “cumplimiento”. Este documento es diseño de producto, no opinión legal.

## Alcance por copropiedad (tenant)

Cada `coproperty_id` tiene:

| Submódulo | Función |
| --- | --- |
| **Plan de cuentas (PUC)** | Catálogo NIIF/PUC Colombia adaptable a PH (fondos, patrimonio, ingresos cuotas, CxC unidades, CxP proveedores, impuestos) |
| **Comprobantes** | Diario, ingreso, egreso, notas; borrador → contabilizado → anulación auditada |
| **Terceros** | Copropietarios/unidades como deudores; proveedores; empleados (pagos) |
| **Cartera ↔ contabilidad** | Cuota de administración causa ingreso + CxC; pago Wompi → recibo de caja automático |
| **Facturación DIAN** | Factura electrónica / documento soporte según tratamiento acordado para cuotas y otros conceptos |
| **Tesorería** | Bancos, conciliación, medios de pago |
| **Presupuesto** | Ordinario y extraordinario; ejecución vs real |
| **NIIF** | Estados financieros, notas, revelaciones PH |
| **Paquete asamblea** | PDF/HTML firmables: presentación + estados + notas + balance |

## Facturación electrónica DIAN

### Objetivo producto

- Emitir desde GestiaPH **factura electrónica de venta** (o esquema validado para **documento equivalente** de cuotas de administración) con **CUFE/CUDE**, XML UBL 2.1 según anexo vigente DIAN, y representación **PDF + QR**.
- Numeración según **resolución** por conjunto (prefijo, rango, vigencia).
- Estados: borrador → enviado DIAN → aceptado / rechazado → nota crédito si aplica.

### Integración técnica (diseño)

| Pieza | Descripción |
| --- | --- |
| **Certificado digital** | Firma XML (gestión segura: HSM/vault; nunca en repo) |
| **PT / API DIAN** | Envío, validación, consulta estado; cola de reintentos idempotente |
| **Anexo técnico** | Versionado: parser de cambios DIAN; pruebas en **habilitación** |
| **Eventos RADIAN** | Roadmap: recepción facturas proveedor, acuse (fase posterior si aplica) |

Referencias oficiales (consultar latest en [stack-catalog](../engineering/stack-catalog.md)): portal [DIAN factura electrónica](https://www.dian.gov.co/impuestos/factura-electronica), documentación técnica de habilitación.

### Relación con cobro residente ([Wompi](../engineering/integracion-wompi.md))

| Momento | Contabilidad | DIAN |
| --- | --- | --- |
| Causación cuota del periodo | Dr CxC unidad / Cr ingreso cuota administración | Factura electrónica (o política acordada) |
| Pago aprobado Wompi | Dr banco / Cr CxC | No segunda factura; actualizar estado cartera |
| Nota crédito / reverso | Comprobante inverso | Nota crédito electrónica si hubo factura |

## Estados financieros NIIF “en un clic”

### Salidas (por periodo cerrado)

1. **Estado de situación financiera** (balance general).
2. **Estado de resultados** (y/o integral si aplica).
3. **Estado de flujo de efectivo** (método indirecto típico en PH).
4. **Notas a los estados financieros** (plantillas PH: fondo de imprevistos, cartera morosa, proveedores, activos fijos zonas comunes, hechos posteriores).
5. **Indicadores** para consejo: mora, liquidez, ejecución presupuestal.

### Motor de cierre

- **Cierre contable** bloquea periodo; asientos de cierre/apertura configurables.
- **Un botón:** `Generar paquete NIIF + asamblea` → composición de informes desde saldos reales (no Excel manual).
- Comparativos: periodo actual vs anterior; variaciones %.

### Marco NIIF

- Por defecto orientación **NIIF para Pymes** donde aplique a copropiedades; permitir políticas contables por conjunto (depreciación áreas comunes, reconocimiento ingresos cuotas, provisión cartera incobrable).
- **Revelaciones** editables por contador antes de publicar (no sustituir juicio profesional).

## Paquete para asamblea de copropietarios

Un único flujo **“Presentación de asamblea”** (es-CO):

| Documento | Contenido |
| --- | --- |
| **Portada / resumen ejecutivo** | Nombre conjunto, periodo, mensaje administrador |
| **Informe de gestión** | PQRS, mantenimiento, mora, obras (datos GestiaPH operación) |
| **Estados financieros NIIF** | Balance, resultados, flujo |
| **Notas** | Anexo notas completas |
| **Balance firmado** | Hoja de balance con bloques de **firma** |
| **Anexos** | Presupuesto vs ejecución, cartera por edades, paz y salvo masivo (opcional) |

### Firmas

- Campos: **Representante legal** (administrador PH / empresa administradora), **Contador público**, **Revisor fiscal** (si obligatorio).
- Soporte: firma dibujada + metadatos; roadmap **firma electrónica** integrada (proveedor CO) con timestamp y hash del PDF.
- PDF final único o carpeta zip; publicación en portal copropietario y acta de asamblea vinculada ([módulo asambleas](mercado-inicial-colombia.md)).

## Roles

| Rol | Permisos |
| --- | --- |
| Contador | Plan cuentas, comprobantes, cierre, DIAN, NIIF, firmas contador |
| Administrador PH | Lectura informes, dispara paquete borrador, informe gestión |
| Revisor fiscal | Lectura + firma RF |
| Copropietario | Publicación aprobada en asamblea (solo versión “aprobada”) |

## Diferenciación vs mercado

| Competidor | GestiaPH |
| --- | --- |
| SIPHO / Helisa PH | Contabilidad fuerte pero UX operación/app residente más débil |
| Edifia / SmartPH | IA y operación; contabilidad/DIAN no es el núcleo |
| Integración solo Siigo | **Libro y DIAN nativos**; export opcional para migración |

## Arquitectura (resumen)

```text
Operación (PQRS, portería) ──┐
Wompi webhooks ────────────┼──► Libro contable (por copropiedad)
Cartera / CxP ─────────────┘           │
                                       ├──► DIAN (XML/CUFE)
                                       └──► NIIF + Paquete asamblea (PDF)
```

Persistencia: mismo PostgreSQL; tablas `journal_*`, `dian_invoice_*`, `financial_statement_run_*` con RLS.

## Fases de entrega

| Fase | Entregable |
| --- | --- |
| **C1** | PUC, comprobantes manuales, tesorería, vínculo cartera (sin DIAN) |
| **C2** | Habilitación DIAN sandbox → factura cuota administración en producción |
| **C3** | Cierre NIIF + estados en pantalla |
| **C4** | **Un clic** paquete asamblea + balance firmado + publicación |
| **C5** | Consolidado multi-conjunto administradora; exógena; RADIAN recepción |

## Riesgos y dependencias

1. **Habilitación como emisor** por NIT del **conjunto** (o estructura que defina el contador).
2. **Cambios normativos DIAN** — equipo debe monitorear anexos.
3. **Responsabilidad profesional** — disclaimers: GestiaPH es herramienta; firmantes responsables del contenido.
4. **Alcance inicial** — no prometer todos los tipos de documento DIAN el día 1 (priorizar factura venta + nota crédito).

## Referencias internas

- [Debate CFO (6 rodadas)](../programa/debates/debate-cfo.md) — alcance GA fiscal, no promesas vinculantes
- [Facturación DIAN (ingeniería)](../engineering/dian-facturacion-electronica.md) · [ADR-003 estrategia DIAN](../architecture/adr/ADR-003-dian-strategy.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Pagos residente / Wompi](modulo-pagos-residente.md) · [integracion-wompi.md](../engineering/integracion-wompi.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia](competencia-ph-colombia.md)

---

---
title: Módulo — Contabilidad DIAN + estados financieros NIIF (Colombia)
status: draft
locale_producto: es-CO
posicion: software_100_por_ciento_colombiano
---

# Contabilidad integrada, facturación DIAN y NIIF en un clic

GestiaPH se posiciona como **software 100 % colombiano** para propiedad horizontal: **operación del conjunto + cartera + contabilidad + facturación electrónica DIAN + informes NIIF**, pensado para **empresas administradoras** y contadores que hoy usan ERP local (Helisa, SIPHO) más hojas de cálculo.

**Eje de valor:** un solo libro contable por copropiedad, alimentado por **recaudo (Wompi)**, **cartera**, **CxP**, **nómina/export** y **manual**; emisión **DIAN** alineada a ingresos; cierre de periodo y **paquete de asamblea** generado en un paso.

> **Cumplimiento legal:** facturación electrónica exige habilitación DIAN, resolución de numeración, **Proveedor Tecnológico** (o modelo acordado con asesoría tributaria) y políticas de conservación XML/CUFE. **NIIF** y formato de revelaciones deben validarse con **contador público / revisor fiscal** antes de marketing de “cumplimiento”. Este documento es diseño de producto, no opinión legal.

## Alcance por copropiedad (tenant)

Cada `coproperty_id` tiene:

| Submódulo | Función |
| --- | --- |
| **Plan de cuentas (PUC)** | Catálogo NIIF/PUC Colombia adaptable a PH (fondos, patrimonio, ingresos cuotas, CxC unidades, CxP proveedores, impuestos) |
| **Comprobantes** | Diario, ingreso, egreso, notas; borrador → contabilizado → anulación auditada |
| **Terceros** | Copropietarios/unidades como deudores; proveedores; empleados (pagos) |
| **Cartera ↔ contabilidad** | Cuota de administración causa ingreso + CxC; pago Wompi → recibo de caja automático |
| **Facturación DIAN** | Factura electrónica / documento soporte según tratamiento acordado para cuotas y otros conceptos |
| **Tesorería** | Bancos, conciliación, medios de pago |
| **Presupuesto** | Ordinario y extraordinario; ejecución vs real |
| **NIIF** | Estados financieros, notas, revelaciones PH |
| **Paquete asamblea** | PDF/HTML firmables: presentación + estados + notas + balance |

## Facturación electrónica DIAN

### Objetivo producto

- Emitir desde GestiaPH **factura electrónica de venta** (o esquema validado para **documento equivalente** de cuotas de administración) con **CUFE/CUDE**, XML UBL 2.1 según anexo vigente DIAN, y representación **PDF + QR**.
- Numeración según **resolución** por conjunto (prefijo, rango, vigencia).
- Estados: borrador → enviado DIAN → aceptado / rechazado → nota crédito si aplica.

### Integración técnica (diseño)

| Pieza | Descripción |
| --- | --- |
| **Certificado digital** | Firma XML (gestión segura: HSM/vault; nunca en repo) |
| **PT / API DIAN** | Envío, validación, consulta estado; cola de reintentos idempotente |
| **Anexo técnico** | Versionado: parser de cambios DIAN; pruebas en **habilitación** |
| **Eventos RADIAN** | Roadmap: recepción facturas proveedor, acuse (fase posterior si aplica) |

Referencias oficiales (consultar latest en [stack-catalog](../engineering/stack-catalog.md)): portal [DIAN factura electrónica](https://www.dian.gov.co/impuestos/factura-electronica), documentación técnica de habilitación.

### Relación con cobro residente ([Wompi](../engineering/integracion-wompi.md))

| Momento | Contabilidad | DIAN |
| --- | --- | --- |
| Causación cuota del periodo | Dr CxC unidad / Cr ingreso cuota administración | Factura electrónica (o política acordada) |
| Pago aprobado Wompi | Dr banco / Cr CxC | No segunda factura; actualizar estado cartera |
| Nota crédito / reverso | Comprobante inverso | Nota crédito electrónica si hubo factura |

## Estados financieros NIIF “en un clic”

### Salidas (por periodo cerrado)

1. **Estado de situación financiera** (balance general).
2. **Estado de resultados** (y/o integral si aplica).
3. **Estado de flujo de efectivo** (método indirecto típico en PH).
4. **Notas a los estados financieros** (plantillas PH: fondo de imprevistos, cartera morosa, proveedores, activos fijos zonas comunes, hechos posteriores).
5. **Indicadores** para consejo: mora, liquidez, ejecución presupuestal.

### Motor de cierre

- **Cierre contable** bloquea periodo; asientos de cierre/apertura configurables.
- **Un botón:** `Generar paquete NIIF + asamblea` → composición de informes desde saldos reales (no Excel manual).
- Comparativos: periodo actual vs anterior; variaciones %.

### Marco NIIF

- Por defecto orientación **NIIF para Pymes** donde aplique a copropiedades; permitir políticas contables por conjunto (depreciación áreas comunes, reconocimiento ingresos cuotas, provisión cartera incobrable).
- **Revelaciones** editables por contador antes de publicar (no sustituir juicio profesional).

## Paquete para asamblea de copropietarios

Un único flujo **“Presentación de asamblea”** (es-CO):

| Documento | Contenido |
| --- | --- |
| **Portada / resumen ejecutivo** | Nombre conjunto, periodo, mensaje administrador |
| **Informe de gestión** | PQRS, mantenimiento, mora, obras (datos GestiaPH operación) |
| **Estados financieros NIIF** | Balance, resultados, flujo |
| **Notas** | Anexo notas completas |
| **Balance firmado** | Hoja de balance con bloques de **firma** |
| **Anexos** | Presupuesto vs ejecución, cartera por edades, paz y salvo masivo (opcional) |

### Firmas

- Campos: **Representante legal** (administrador PH / empresa administradora), **Contador público**, **Revisor fiscal** (si obligatorio).
- Soporte: firma dibujada + metadatos; roadmap **firma electrónica** integrada (proveedor CO) con timestamp y hash del PDF.
- PDF final único o carpeta zip; publicación en portal copropietario y acta de asamblea vinculada ([módulo asambleas](mercado-inicial-colombia.md)).

## Roles

| Rol | Permisos |
| --- | --- |
| Contador | Plan cuentas, comprobantes, cierre, DIAN, NIIF, firmas contador |
| Administrador PH | Lectura informes, dispara paquete borrador, informe gestión |
| Revisor fiscal | Lectura + firma RF |
| Copropietario | Publicación aprobada en asamblea (solo versión “aprobada”) |

## Diferenciación vs mercado

| Competidor | GestiaPH |
| --- | --- |
| SIPHO / Helisa PH | Contabilidad fuerte pero UX operación/app residente más débil |
| Edifia / SmartPH | IA y operación; contabilidad/DIAN no es el núcleo |
| Integración solo Siigo | **Libro y DIAN nativos**; export opcional para migración |

## Arquitectura (resumen)

```text
Operación (PQRS, portería) ──┐
Wompi webhooks ────────────┼──► Libro contable (por copropiedad)
Cartera / CxP ─────────────┘           │
                                       ├──► DIAN (XML/CUFE)
                                       └──► NIIF + Paquete asamblea (PDF)
```

Persistencia: mismo PostgreSQL; tablas `journal_*`, `dian_invoice_*`, `financial_statement_run_*` con RLS.

## Fases de entrega

| Fase | Entregable |
| --- | --- |
| **C1** | PUC, comprobantes manuales, tesorería, vínculo cartera (sin DIAN) |
| **C2** | Habilitación DIAN sandbox → factura cuota administración en producción |
| **C3** | Cierre NIIF + estados en pantalla |
| **C4** | **Un clic** paquete asamblea + balance firmado + publicación |
| **C5** | Consolidado multi-conjunto administradora; exógena; RADIAN recepción |

## Riesgos y dependencias

1. **Habilitación como emisor** por NIT del **conjunto** (o estructura que defina el contador).
2. **Cambios normativos DIAN** — equipo debe monitorear anexos.
3. **Responsabilidad profesional** — disclaimers: GestiaPH es herramienta; firmantes responsables del contenido.
4. **Alcance inicial** — no prometer todos los tipos de documento DIAN el día 1 (priorizar factura venta + nota crédito).

## Referencias internas

- [Debate CFO (6 rodadas)](../programa/debates/debate-cfo.md) — alcance GA fiscal, no promesas vinculantes
- [Facturación DIAN (ingeniería)](../engineering/dian-facturacion-electronica.md) · [ADR-003 estrategia DIAN](../architecture/adr/ADR-003-dian-strategy.md)
- [Empresa administradora](modulo-empresa-administradora.md)
- [Pagos residente / Wompi](modulo-pagos-residente.md) · [integracion-wompi.md](../engineering/integracion-wompi.md)
- [Mercado inicial Colombia](mercado-inicial-colombia.md)
- [Competencia](competencia-ph-colombia.md)