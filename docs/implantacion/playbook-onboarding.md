---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Playbook de onboarding — checklist único ejecutable

Versión única. Reemplaza el concatenado histórico
`docs/programa/playbook-onboarding-cliente.md` (varias versiones pegadas;
queda como registro, no como instrucción).

## 0. Clasificación (24 h)

- [ ] Tipo de cliente: P-ADM / P-COP / P-AUTO / P-CTR ([README](README.md))
- [ ] Conjuntos del piloto elegidos (máx. 3) y responsable por conjunto
- [ ] Primer valor acordado: portería o PQRS, con fecha

## 1. Cuenta y estructura (días 0–7)

- [ ] Administradora creada (P-ADM) o conjunto autogestionado (P-AUTO)
- [ ] Copropiedad(es) del piloto creada(s) con NIT y ciudad reales
- [ ] Administrador invitado desde el paso `admin_invited` del wizard
      (invitación idempotente al correo del contacto del lead ganado;
      reintentar no duplica) y acceso verificado en vivo, con la aceptación
      registrada en el checklist (`admin_accepted`)
- [ ] Los 5 pasos del wizard quedan `done` (`account_linked`,
      `tenant_created`, `admin_invited`, `units_imported`,
      `sedes_configured`); `ready` solo se marca con el checklist completo
      (422 si falta algún paso o ítem)
- [ ] Roles asignados: administración, portería, contador; consejo cuando
      aplique

## 2. Datos (por copropiedad)

- [ ] Unidades importadas con la [plantilla](plantilla-datos/README.md)
      (`POST /v1/onboarding/imports`, CSV o `.xlsx`)
- [ ] El archivo carga unidades y, si trae las columnas, copropietarios,
      residentes y un borrador de coeficientes; los saldos **aún no** se
      importan (el paso `units_imported` solo observa que el tenant ya tiene
      unidades) — lo que falte se carga/verifica a mano y se firma en el
      [checklist go-live](checklist-go-live.md)
- [ ] Coeficientes suman 100% (verificación firmada, no automática)

## 3. Pagos y fiscal (si entra en el piloto)

- [ ] Wompi: seguir [wompi.md](wompi.md) (fuente única) y probar un pago
      real de bajo valor antes del go-live
- [ ] DIAN: seguir [dian.md](dian.md); sin resolución/certificado no se
      promete factura electrónica

## 4. Primer valor (30 días)

- [ ] Portería registrando visitantes/paquetería a diario **o** PQRS
      radicadas y respondidas en la plataforma
- [ ] Capacitación de la persona que opera a diario
      ([capacitacion/](capacitacion/README.md))
- [ ] Revisión 30/60/90 con el cliente: uso real, no pantallas instaladas

## 5. Go-live

- [ ] [Checklist go-live](checklist-go-live.md) firmado
- [ ] Acta de entrega con alcance real (incluye la lista "aún manual")
