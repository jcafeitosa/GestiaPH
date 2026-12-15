---
status: accepted
locale: es-CO
owner: FDE C
last_updated: 2026-12-12
---

# Migración desde sistema legado

Primera migración (desde Excel/Helisa/Siigo/SIPHO/PH Fácil u otro). El
cambio de administradora con GestiaPH ya operando es otro flujo:
[traspaso-administradora.md](traspaso-administradora.md) (M31).

| Dato origen | Destino hoy | Cómo |
| --- | --- | --- |
| Unidades (código, tipo, piso, área) | import CSV | [plantilla-datos](plantilla-datos/README.md) |
| Copropietarios, coeficientes, contactos | aún manual | carga verificada + firma go-live |
| Saldos iniciales de cartera | aún manual | corte a fecha acordada, conciliado contra el legado |
| Histórico PQRS | no se migra completo | se conserva export del legado como archivo; PQRS abiertas se re-radican |
| Documentos/actas | archivo | se suben los vigentes; el histórico queda en el repositorio del cliente |

Reglas: fecha de corte única por copropiedad; el legado queda solo-lectura
después del corte; ninguna cifra de cartera entra sin conciliación
firmada. No prometer migración automática de coeficientes/saldos: el
import actual no los acepta (handoff FDE-05/06).
