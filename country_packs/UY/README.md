# country_packs/UY - Uruguay

## Descrição
 country_pack para Uruguay (UY), siguiendo el patrón estándar del proyecto GestiaPH.

## country_pack Details
- **country_code**: UY
- **country_pack_version**: 1.0.0
- **country_packs_supported**: ["UY"] (implementado)

## holiday_calendar.json
 Contiene 10 feriados nacionales uruguayos, incluyendo:
- Día de la Independencia (25 de mayo)
- Inicio do Carnaval (18 de fevereiro)
- Día del Trabajador (1 de maio)
- Navidad (25 de decembro)

## currency.json
- Currency: UYU (Peso Uruguaio)
- Format: #,##0.# (formato uruguayo com separadores de decimal e milhares)

## timezone.json
- Timezone: America/Montevideo
- UTC Offset: UTC-3
- DST: Não (não aplica horário de verão)

## locale.json
- Language: es-UY (español uruguayo)
- Number format: #,##0.# (ponto como separador de milhares, vírgula como decimal)
- Date format: dd/MM/yyyy

## document_types.json
- CI: Cédula de Identidad (7-8 dígitos)
- RUT: Rol Único Tributário (1-2 dígitos + hífen + 7-8 dígitos + hífen + 1 dígito)

## fiscal_provider.json
- DGI
- Servicios de CFE - Comprobantes Fiscales Electrónicos

## jurisdiction_rule.json
- 2 rules principais: coefficient_sum_tolerance, retention_percentage
- Validación de coeficientes para cálculos matemáticos

## bank_providers.json
- Principais bancos uruguaios: Banco de la República, Banco Santander Uruguay

## Expansão Futura
- Fácil expansão via: `cp -r country_packs/UY country_packs/<NOVO>`
- Padrão verificado e reutilizável sem modificações en el core

## Autor yFecha
Implementado: 2026-12-17
Versión: 1.0.0
