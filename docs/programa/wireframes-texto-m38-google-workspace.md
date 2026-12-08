---
title: Wireframes texto — M38 Google Workspace
status: accepted
locale_producto: es-CO
---

# Wireframes texto — L1 administradora y L2 conjunto

## 1. L2 — `/admin/google` · documentos

```
+------------------------------------------------------------------+
| Google · Conjunto Torres del Parque  [ Correo | Agenda | Docs | Permisos ]
+------------------------------------------------------------------+
| Titular Google: Copropiedad (L2)   Cuenta: administracion@torres... |
+------------------------------------------------------------------+
| Reglamento PH 2024.pdf     Vigente   Drive  [Abrir] [Historial]  |
| Acta asamblea 2025-11-01   Firmada   M36   [Abrir]               |
+------------------------------------------------------------------+
```

## 2. L1 — `/director/google` · documentos portfolio

```
+------------------------------------------------------------------+
| Google · Empresa Administradora XYZ  [ Correo | Agenda | Docs | Permisos ]
+------------------------------------------------------------------+
| Titular Google: Administradora (L1)   dominio: @adminxyz.com.co    |
+------------------------------------------------------------------+
| Plantilla contrato L1-L2.pdf          Portfolio/Plantillas       |
| Política tratamiento datos 2025       Empresa/Politicas            |
| Carpeta Torres del Parque             PorConjunto/torres-parque    |
+------------------------------------------------------------------+
```

## 3. L2 — `/admin/google/permisos`

```
+------------------------------------------------------------------+
| Permisos Google — Conjunto (solo roles de esta copropiedad)        |
+------------------------------------------------------------------+
| Rol              | Gmail      | Calendar   | Drive /Oficial      |
| Administrador PH | R S Mod    | CRUD       | CRUD (sin eliminar) |
| Secretaría cons. | R          | CRUD       | R + subir actas     |
+------------------------------------------------------------------+
| [ Guardar ]  Auditoría M34 / M37                                   |
+------------------------------------------------------------------+
```

## 4. L1 — `/director/google/permisos`

```
+------------------------------------------------------------------+
| Permisos Google — Administradora (equipo empresa, no residentes) |
+------------------------------------------------------------------+
| Rol director     | Gmail portfolio | Agenda | Drive /Empresa     |
| Analista cobranza| R + enviar L1   | R      | R plantillas        |
+------------------------------------------------------------------+
```