---
title: Plantillas de comunicación de crisis en copropiedad (CR-01 a CR-05)
status: draft
locale: es-CO
owner: CPO + COO (aprobación); Legal para CR-05 (G-LEGAL-OPS)
refs: "#417 (RF-145); GAP-23"
---

# Plantillas de comunicación de crisis (CR-01 a CR-05)

Completan el extracto del [playbook de crisis](playbook-comunicacion-crisis-ph.md),
que solo trae CR-01 y CR-03. Todas son **borrador**: ninguna se usa en producción
hasta que su aprobador la marque como aprobada en la tabla de estado.

## Reglas de uso

- Editar solo los campos entre corchetes, y solo con hechos verificados por
  portería, guardia o administración.
- No nombrar víctimas sin autorización familiar o de autoridad.
- Sin enlaces externos en CR-05.
- Envío por el flujo del playbook: rol `crisis_publisher`, modo `urgente` de M6
  y registro `crisis_communication_sent` en M34.

## Plantillas

### CR-01 Evacuación

**Asunto:** `ALERTA — evacuación [torre/área]`

> Siga instrucciones de brigada y rutas de evacuación señalizadas. No use
> ascensores. Punto de encuentro: [lugar]. Más información por canales oficiales
> del conjunto.

### CR-02 Amenaza o seguridad

**Asunto:** `AVISO DE SEGURIDAD — [torre/área]`

> Se reporta [situación verificada] en [torre/área] a las [hora]. Portería y
> administración están atendiendo. No se acerque al lugar. Contacto portería:
> [tel. del conjunto].

### CR-03 Personas atrapadas en ascensor

**Asunto:** `ALERTA — ascensor [torre]`

> Reportamos personas en ascensor [torre]. Servicio técnico y bomberos notificados.
> Evite el ascensor [identificación]. Contacto portería: [tel. del conjunto].

### CR-04 Corte de agua o energía mayor a 4 h

**Asunto:** `Corte de [agua/energía] — [torre/área]`

> Desde las [hora] hay corte de [servicio] en [torre/área] por [causa verificada].
> Tiempo estimado de restablecimiento: [hora, o "sin estimado confirmado"].
> Informaremos por este mismo canal cada [intervalo]. Contacto: [tel. del conjunto].

### CR-05 Fuga de datos o intento de fraude del conjunto

**Asunto:** `Aviso importante: intento de fraude o fuga de datos`

> La administración informa que [hecho verificado]. No responda mensajes que pidan
> claves, pagos o datos personales, aunque parezcan venir del conjunto. Confirme
> cualquier solicitud llamando a [tel. del conjunto].
>
> `[PENDIENTE: texto revisado por abogado, G-LEGAL-OPS]`

## Estado de aprobación

| Plantilla | Origen de la redacción | Aprobación | Estado |
| --- | --- | --- | --- |
| CR-01 | Playbook (extracto) | `[PENDIENTE: CPO + COO]` | borrador |
| CR-02 | Este documento | `[PENDIENTE: CPO + COO]` | borrador |
| CR-03 | Playbook (extracto) | `[PENDIENTE: CPO + COO]` | borrador |
| CR-04 | Este documento | `[PENDIENTE: CPO + COO]` | borrador |
| CR-05 | Este documento | `[PENDIENTE: Legal, G-LEGAL-OPS]` | borrador |

El gate G-OPS del playbook pide al menos 3 plantillas aprobadas en el piloto de
administración. Hoy hay 0 aprobadas, así que el gate no se cumple.

## Referencias

- [Playbook de comunicación de crisis (GAP-23)](playbook-comunicacion-crisis-ph.md)
- [Registro de tabletop de crisis](tabletop-crisis-ph.md)
- [Runbook de incidente de privacidad (Ley 1581)](runbook-incidente-privacidad.md), para CR-05
