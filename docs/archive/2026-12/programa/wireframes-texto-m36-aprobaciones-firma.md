---
title: Wireframes texto — M36 aprobaciones y firma
status: accepted
locale_producto: es-CO
---

# Wireframes texto — DB-B / DB-D / email firmante

## 1. Bandeja consejo `/consejo/aprobaciones`

```
+------------------------------------------------------------------+
| Consejo · Torres del Parque                                         |
+------------------------------------------------------------------+
| [ Pendientes de firma (4) ] [ En votación M10 ] [ Historial ]      |
+------------------------------------------------------------------+
| Contrato ascensor 2026 — TRIPLE (2/3 firmado)  [Ver] [Firmar]    |
| Acta sesión 2026-01-10 — BOARD_ALL (5/7)       [Ver]            |
| Orden pago $12M — DUAL (espera tesorero)         —                |
+------------------------------------------------------------------+
```

## 2. Crear flujo — admin `/admin/documentos/firma/nueva`

```
+------------------------------------------------------------------+
| Documento: [ Subir PDF | Generar desde plantilla ▼ ]               |
| Tipo: [ Contrato proveedor ▼ ]  Umbral COP: [ auto desde M32 ]   |
| Modo aprobación: ( ) SIMPLE  (•) TRIPLE  ( ) Todo el consejo       |
| Firmantes: [Presidente] [Tesorero] [+ Contador externo]          |
| Orden: (•) Secuencial  ( ) Paralelo                                |
| [ Enviar a firma ]                                                 |
+------------------------------------------------------------------+
| Aviso legal Ley 527 / herramienta de gestión                       |
+------------------------------------------------------------------+
```

## 3. Vista firmante (web / app — enlace token)

```
+------------------------------------------------------------------+
| Firmar documento — GestiaPH + [ZapSign]                            |
+------------------------------------------------------------------+
| PDF preview (scroll)                                               |
| [ Campo firma aquí ]                                               |
| [ Acepto términos ]  Código OTP: [______] [Validar]                |
| [ Firmar y finalizar ]  [ Rechazar con motivo ]                   |
+------------------------------------------------------------------+
```