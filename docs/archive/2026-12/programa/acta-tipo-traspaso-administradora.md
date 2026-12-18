---
title: Acta tipo — Traspaso de administración (M31 / G-MIGRATION-ADMIN)
status: draft
locale_producto: es-CO
jurisdiction: Colombia
disclaimer: Diseño de producto y plantilla borrador. No constituye asesoría legal. Revisión obligatoria por abogado CO antes de uso comercial.
gate: G-MIGRATION-ADMIN
related:
  - ../product/modulo-cambio-administradora.md
  - playbook-onboarding-cliente.md
  - wireframes-texto-m31-traspaso-administradora.md
---

# Acta tipo — Traspaso de empresa administradora de copropiedad

Plantilla para adjuntar al flujo **M31** en GestiaPH. Los campos `«…»` se completan en UI o PDF firmado externamente.

---

## 1. Identificación

| Campo | Valor |
| --- | --- |
| Copropiedad (razón social / nombre) | «NOMBRE_CONJUNTO» |
| NIT copropiedad | «NIT_CONJUNTO» |
| Dirección / ciudad | «CIUDAD» |
| Acta de constitución / reglamento (ref.) | «REF_PH» |

## 2. Partes

| Rol | Nombre / razón social | NIT | Representante legal | Documento ID |
| --- | --- | --- | --- | --- |
| **Administradora saliente** | «ADM_SALIENTE» | «NIT_SAL» | «REP_SAL» | «CC_SAL» |
| **Administradora entrante** | «ADM_ENTRANTE» | «NIT_ENT» | «REP_ENT» | «CC_ENT» |
| **Copropiedad** (órgano decisor) | Consejo / asamblea según reglamento | — | «PRESIDENTE_CONSEJO» | «CC_PRES» |

**Designación contador de transición (opcional):** «NOMBRE_CONTADOR» — NIT «NIT_CONT» — vigencia desde «FECHA_CORTE».

## 3. Antecedentes

1. La copropiedad ha decidido «cambiar / ratificar» la administración profesional mediante «acta asamblea / decisión consejo» del «FECHA_DECISION_INST», ref. «ACTA_REF».
2. Las partes acuerdan ejecutar el traspaso operativo y documental a través de la plataforma **GestiaPH** (módulo traspaso), sin perjuicio de las obligaciones legales de la **Ley 675 de 2001** y normas concordantes.

## 4. Objeto del traspaso

Transferir a la administradora entrante la **custodia operativa** de la información de la copropiedad gestionada en GestiaPH, conforme paquete **G-MIGRATION-ADMIN**:

- Directorio unidades, coeficientes, residentes y censos
- PQRS históricos cerrados y abiertos (según política acordada)
- Cartera y estados de cuenta (sin alterar titularidad de obligaciones de copropietarios)
- Documentos oficiales del repositorio del conjunto
- Configuración portería, hardware y personal asignado al conjunto
- Integraciones activas (pagos Wompi por `coproperty_id`, Google Workspace L1/L2 si aplica)

**Excluido del alcance automático:** liquidaciones laborales, nómina, contratos de terceros no digitalizados, obligaciones fiscales propias de cada NIT empleador.

## 5. Fecha y hora de corte

| Concepto | Valor |
| --- | --- |
| **Fecha corte operativo** | «FECHA_CORTE» hora «HH:MM» (`America/Bogota`) |
| **Período contable cerrado hasta** | «CIERRE_CONTABLE» |
| Modo conjunto en plataforma | Mantenimiento desde «T_INICIO_MIG» hasta confirmación triple consentimiento |

## 6. Consentimiento triple (GestiaPH)

Cada parte registra en GestiaPH (timestamp, usuario, IP, versión de términos):

| # | Parte | Declaración mínima (es-CO) |
| --- | --- | --- |
| 1 | Saliente | Entrego la información acordada; revoco accesos según plazo; acepto ventana de lectura **30 días** para PQRS/documentos cerrados (salvo `G-LEGAL-OPS` distinto) |
| 2 | Entrante | Acepto recepción; asumo continuidad operativa desde el corte; completaré capacitación y onboarding GestiaPH |
| 3 | Copropiedad | Ratifico la decisión; designo / confirma contador de transición; autorizo el cambio de `management_company_id` |

**Sin los tres registros:** el estado `completado` **no** se habilita en M31.

## 7. Pagos y Wompi

- El titular contractual del recaudo por copropiedad permanece el **NIT de la copropiedad** (modelo Judge D1).
- Los webhooks y conciliaciones se enrutan por `coproperty_id`; la administradora entrante recibe rol operativo tras el corte.

## 8. Protección de datos personales

Tratamiento conforme política de la copropiedad y **Ley 1581 de 2012**. GestiaPH actúa como encargado según contrato SaaS. Acceso de la saliente post-corte: **solo lectura** limitada y auditable durante el plazo acordado.

## 9. Firmas (físicas o electrónicas)

| Firma | Nombre | Cargo | Fecha |
| --- | --- | --- | --- |
| Administradora saliente | | | |
| Administradora entrante | | | |
| Presidente consejo / representante copropiedad | | | |

> Firma electrónica vía **M36** cuando gate **G-LEGAL-ESIGN** esté cumplido; hasta entonces PDF adjunto en M31.

## 10. Anexos sugeridos

- A. Listado copropietarios y coeficientes (export M1)
- B. Balance de transición NIIF (contador)
- C. Inventario proveedores críticos (M24)
- D. Acta asamblea / consejo que ordenó el cambio

---

## Checklist Legal (marcar antes de GA M31)

| # | Ítem | Estado |
| --- | --- | --- |
| L1 | Dictamen abogado sobre plazo lectura saliente | ⬜ |
| L2 | Cláusula multas/sanciones y convivencia alineada M25 | ⬜ |
| L3 | Compatibilidad con contrato MSA GestiaPH | ⬜ |
| L4 | Copia UI es-CO de consentimientos = esta acta | ⬜ |

---

## Referencias internas

- [modulo-cambio-administradora.md](../../../product/modulo-cambio-administradora.md)
- [playbook-onboarding-cliente.md](../../../implantacion/playbook-onboarding.md) § M31
- [blueprint-tenant-rls.md](../../../architecture/blueprint-tenant-rls.md)
- Gate **G-MIGRATION-ADMIN** en [critico-consolidado.md](critico-consolidado.md)