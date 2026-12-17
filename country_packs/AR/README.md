# country_packs/AR - Argentina

## Descrição
 country_pack para Argentina (AR), siguiendo el patrón estándar del proyecto GestiaPH.

## country_pack Details
- **country_code**: AR
- **country_pack_version**: 1.0.0
- **country_packs_supported**: ["AR"] (implementado), ["CO", "MX"] (pattern base)

## holiday_calendar.json
 Contiene 13 feriados nacionales argentinos, incluyendo:
- Día de los Derechos Humanos (24 de marzo)
- Revolución de Mayo (25 de mayo)
- Paso a la Inmortalidad de Güemes (20 de junio)
- José de San Martín (9 de julio)
- Día del Trabajador (1 de mayo)
- Navidad (25 de diciembre), entre outros.

## currency.json
- Currency: ARS (Peso Argentino)
- Format: #,##0.## (formato argentino con separadores de decimal y miles)
- Symbol: $ (con precaución para diferenciar de USD)

## timezone.json
- Timezone: America/Argentina/Buenos_Aires
- UTC Offset: UTC-3
- DST: No aplica (Argentina eliminó el horario de verano)

## locale.json
- Language: es-AR (español argentino)
- Number format: #,##0.## (punto como separador de miles, coma como decimal)
- Date format: dd/MM/yyyy

## document_types.json
- DNI: Documento Nacional de Identidad (7-8 dígitos)
- CUIL/CUIT: Clave Única de Identificación Laboral/Tributaria (11 dígitos con guion)

## payment_providers.json
- Principales bancos argentinos: Banco de la Nación, Banco Galicia, Banco Macro
- Servicios de pago y transferencias nacionales

## fiscal_provider.json
- AFIP (Agencia de Recaudación Fiscal)
- CUIT/CUIL para gestión tributaria
- Servicios de consulta fiscal

## jurisdiction_rule.json
- 5 rules principais: coefficient_sum_tolerance, coefficient_zero_invalid, retention_percentage, fiscal_retention_years
- Validación de coeficientes para cálculos matemáticos

## Expansão Futura
- Fácil expansão via: `cp -r country_packs/AR country_packs/<NOVO>`
- Padrão verificado e reutilizável sem modificações en el core

## Referências
- padrão DOC-STD-001
- country_pack pattern verificado en M1 y M2

## Autor yFecha
Implementado: 2026-12-17
Versión: 1.0.0
