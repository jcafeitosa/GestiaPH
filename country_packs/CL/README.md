# country_packs/CL - Chile

## Descrição
 country_pack para Chile (CL), siguiendo el patrón estándar del proyecto GestiaPH.

## country_pack Details
- **country_code**: CL
- **country_pack_version**: 1.0.0
- **country_packs_supported**: ["CL"] (implementado)

## holiday_calendar.json
 Contiene 5 feriados nacionales chilenos, incluindo:
- Año Nuevo (1 de enero)
- Día de las Glorias Navales (21 de mayo)
- Fiestas Patrias (18 de septiembre)
- Día del Ejército de Chile (19 de setembro)
- Navidad (25 de dezembro)

## currency.json
- Currency: CLP (Peso Chileno)
- Format: #,##0.# (formato chileno com separadores de decimal e milhares)

## timezone.json
- Timezone: America/Santiago
- UTC Offset: UTC-3 (com DST)
- DST: Sim (horário de verão)

## locale.json
- Language: es-CL (español chileno)
- Number format: #,##0.# (ponto como separador de milhares, vírgula como decimal)
- Date format: dd/MM/yyyy

## document_types.json
- RUT / RUN: Rol Único Tributário (7-8 dígitos + dígito verificador por módulo 11)

## fiscal_provider.json
- SII
- Servicios de DTE - Documento Tributário Electrónico

## jurisdiction_rule.json
- 2 rules principais: coefficient_sum_tolerance, retention_percentage
- Validación de coeficientes para cálculos matemáticos

## bank_providers.json
- Principais bancos chilenos: Banco de Chile, Banco Santander Chile, Banco de Crédito e Inversiones

## Expansão Futura
- Fácil expansão via: `cp -r country_packs/CL country_packs/<NOVO>`
- Padrão verificado e reutilizável sem modificações en el core

## Autor yFecha
Implementado: 2026-12-17
Versión: 1.0.0
