# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)). Matriz **certificado vs best effort** em debate CSO.

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1 certificado:** ZKTeco PUSH + Hikvision ISAPI (tras acta lab).
- **Edge agent (INT-M25)** container opcional na VLAN quando dispositivos não são cloud-reachable. ACL broker: **INT-M26**; ADR-001 permanece sob CTO (sem mudanças CSO).
- Eventos normalizados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}` e alarmas `gestiaph/{coproperty_id}/security/alarm/{device_id}`.
- **MQTT produção (debate R6):** Mosquitto com auth por agente/device; **ACL por `coproperty_id`** nos tópicos `gestiaph/{coproperty_id}/#`; **sem** `allow_anonymous` em prod (data de corte = decisão programa #5 em [decisoes-pendentes-integracoes.md](../../programa/decisoes-pendentes-integracoes.md)).
- Backend usa client MQTT com credencial de serviço limitada; segredos em vault, não em `.env` plano em prod.

### Nomenclatura

Nome canônico: `ADR-004-access-oem-adapters.md`. Espelho opcional: `brain/adr/ADR-004-access-oem-adapters.md`.

Validação física H1: [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md).

## Consequências

- (+) D3 produto; timeline única portería + seguridad.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 e Suprema H3 — best effort; projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate **G-HW-OEM**.
- **Veredicto:** seguir; acta lab ZKTeco + Hik antes de copy «Soportado».

---

# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)). Matriz **certificado vs best effort** en debate CSO.

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1 certificado:** ZKTeco PUSH + Hikvision ISAPI (tras acta lab).
- **Edge agent (INT-M25)** container opcional na VLAN quando dispositivos não são cloud-reachable. ACL broker: **INT-M26**; ADR-001 permanece sob CTO (sin cambios CSO).
- Eventos normalizados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}` e alarmas `.../security/alarm/{device_id}`.

## Consequências

- (+) D3 produto; timeline única portería + seguridad.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 e Suprema H3 — best effort; projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate G-HW-OEM.
- **Veredicto:** seguir; acta lab ZKTeco + Hik antes de copy «Soportado».

---

# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)). Matriz **certificado vs best effort** en debate CSO.

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1 certificado:** ZKTeco PUSH + Hikvision ISAPI (tras acta lab).
- **Edge agent (INT-M25)** container opcional na VLAN quando dispositivos não são cloud-reachable. ACL broker: **INT-M26**; ADR-001 permanece sob CTO (sin cambios CSO).
- Eventos normalizados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}` e alarmas `.../security/alarm/{device_id}`.

## Consequências

- (+) D3 produto; timeline única portería + seguridad.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 e Suprema H3 — best effort; projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate G-HW-OEM.
- **Veredicto:** seguir; acta lab ZKTeco + Hik antes de copy «Soportado».

---

# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)). Matriz **certificado vs best effort** em debate CSO.

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1 certificado:** ZKTeco PUSH + Hikvision ISAPI (tras acta lab).
- **Edge agent (INT-M25)** container opcional na VLAN quando dispositivos não são cloud-reachable. ACL broker: **INT-M26**; ADR-001 permanece sob CTO (sem mudanças CSO).
- Eventos normalizados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}` e alarmas `gestiaph/{coproperty_id}/security/alarm/{device_id}`.
- **MQTT produção (debate R6):** Mosquitto com auth por agente/device; **ACL por `coproperty_id`** nos tópicos `gestiaph/{coproperty_id}/#`; **sem** `allow_anonymous` em prod (data de corte = decisão programa #5 em [decisoes-pendentes-integracoes.md](../../programa/decisoes-pendentes-integracoes.md)).
- Backend usa client MQTT com credencial de serviço limitada; segredos em vault, não em `.env` plano em prod.

### Nomenclatura

Nome canônico: `ADR-004-access-oem-adapters.md`. Espelho opcional: `brain/adr/ADR-004-access-oem-adapters.md`.

Validação física H1: [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md).

## Consequências

- (+) D3 produto; timeline única portería + seguridad.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 e Suprema H3 — best effort; projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate **G-HW-OEM**.
- **Veredicto:** seguir; acta lab ZKTeco + Hik antes de copy «Soportado».

---

# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)). Matriz **certificado vs best effort** en debate CSO.

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1 certificado:** ZKTeco PUSH + Hikvision ISAPI (tras acta lab).
- **Edge agent (INT-M25)** container opcional na VLAN quando dispositivos não são cloud-reachable. ACL broker: **INT-M26**; ADR-001 permanece sob CTO (sin cambios CSO).
- Eventos normalizados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}` e alarmas `.../security/alarm/{device_id}`.

## Consequências

- (+) D3 produto; timeline única portería + seguridad.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 e Suprema H3 — best effort; projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate G-HW-OEM.
- **Veredicto:** seguir; acta lab ZKTeco + Hik antes de copy «Soportado».

---

# ADR-004: Access control OEM adapters

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Requisito: ZKTeco, Hikvision, Dahua, HID, Suprema ([integracion-hardware-acceso.md](../../engineering/integracion-hardware-acceso.md)).

## Decisão

- Interface `VendorAdapter` por fabricante; modelo canónico `AccessEvent`, `Credential`, `Device`.
- **H1:** ZKTeco PUSH + Hikvision ISAPI.
- **Edge agent** container opcional na VLAN quando dispositivos não são cloud-reachable.
- Eventos normalizados publicados em MQTT `gestiaph/{coproperty_id}/access/event/{device_id}`.

## Consequências

- (+) D3 produto; timeline única portería.
- (−) Matriz firmware por modelo — manutenção contínua.
- (−) HID H4 pode exigir integrador físico — projeto separado.

## Crítico (rodada 5)

- **Risco:** scope H1 sem hardware lab = demos fake — gate G6.
- **Veredicto:** seguir; comprar/alugar 1 lector ZKTeco + 1 Hik para lab.
