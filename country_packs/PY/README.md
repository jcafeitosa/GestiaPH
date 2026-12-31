# country_packs/PY - Paraguay

## Descrição
 country_pack para Paraguay (PY), siguiendo el patrón estándar del proyecto GestiaPH.

## country_pack Details
- **country_code**: PY
- **country_pack_version**: 1.0.0
- **country_packs_supported**: ["PY"] (implementado)

## holiday_calendar.json
 Contiene 5 feriados nacionales paraguayos, incluindo:
- Día de la Independencia (15 de mayo)
- Día de la Independencia del Paraguay (15 de agosto)
- Día de la Virgen de los Milagros (8 de diciembre)
- Navidad (25 de dezembro)

## currency.json
- Currency: PYG (Guarani Paraguayo)
- Format: #,##0.# (formato paraguaio com separadores de decimal e milhares)

## timezone.json
- Timezone: America/Asuncion
- UTC Offset: UTC-4 (com DST)
- DST: Sim (horário de verão)

## locale.json
- Language: es-PY (español paraguaio)
- Number format: #,##0.# (ponto como separador de milhares, vírgula como decimal)
- Date format: dd/MM/yyyy

## document_types.json
- CI: Cédula de Identidad (6-8 dígitos)
- RUC: Registro Único Contribuinte (9 dígitos + guión)

## fiscal_provider.json
- SET / DNIT
- Servicios de facturación electrónica Sifen

## jurisdiction_rule.json
- 2 rules principales: coefficient_sum_tolerance, retention_percentage
- Validación de coeficientes para cálculos matemáticos

## bank_providers.json
- Principais bancos paraguaios: Banco Nacional, Banco de la Nación

## Expansão Futura
- Fácil expansão via: `cp -r country_packs/PY country_packs/<NOVO>`
- Padrão verificado e reutilizável sem modificações en el core

## Autor yFecha
Implementado: 2026-12-17
Versión: 1.0.0
