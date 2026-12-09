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

### Nomenclatura

Nome canônico: `ADR-004-access-oem-adapters.md`. Espelho opcional: `brain/adr/ADR-004-access-oem-adapters.md`.

Validação física H1: [acta-lab-h1-hardware.md](../../programa/acta-lab-h1-hardware.md).
