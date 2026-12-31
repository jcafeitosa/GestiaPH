# Country Pack: Colombia (CO)

## Overview
Este country pack contém toda a configuração específica da Colômbia para o módulo M1 (Directorio y Onboarding). Segue o padrão multi-país do GestiaPH: núcleo neutro + country packs por jurisdição.

## Arquivos Incluídos

### `jurisdiction_rule.json`
Regras de jurisdição carregáveis na tabela `jurisdiction_rule` do banco de dados:
- `coefficient_sum_tolerance`: tolerância para soma de coeficientes (padrão 0 = exato 100%)
- `coefficient_zero_invalid`: coeficiente zero inválido
- `person_retention`: retenção de dados pessoais (Ley 1581)
- `coefficient_publish_gate`: gate de publicação de versões
- `unit_code_unique_per_coproperty`: unit_code único por copropriedade
- `coproperty_management_statuses`: estados de management_company

### `document_types.json`
Tipos de documento colombianos válidos:
- `CC` (Cédula de Ciudadanía): 7-10 dígitos
- `NIT` (Número de Identificación Tributaria): formato NNN-NNNNNN-N
- `CE` (Cédula de Extranjería): 7-12 dígitos com hífen

### `currency.json`
Configuração de moeda:
- `iso_code`: "COP"
- `name`: "Peso Colombiano"
- `symbol`: "$"
- `display_format`: "#,##0.00 ₡"

### `timezone.json`
Fuso horário:
- `iana_name`: "America/Bogota"
- `utc_offset`: "-05:00"
- `dst`: false

### `locale.json`
Configurações de locale:
- `identifier`: "es-CO"
- `number_format`: "1.234,56"
- `date_format`: "DD/MM/YYYY"
- `time_format`: "HH:mm"

### `payment_providers.json`
Provedores de pagamento ativos:
- `Wompi`: cobrança, devolução, conciliação

### `fiscal_provider.json`
Provedor fiscal:
- `type`: "DIAN" (Dirección de Impuestos y Aduanas Nacionales)
- `services`: facturacion_electronica, consulta_estado, anulacion

### `data_protection.json`
Proteção de dados pessoais:
- `person_retention_days`: null (sem expurgo automático)
- `legal_basis`: "Ley 1581 de 2012 y decretos reglamentarios"
- `rights`: acesso, rectificacion, actualizacion, suprimir

### `holiday_calendar.json`
Feriados nacionais e religiosos da Colômbia (12 feriados):
- Año Nuevo (01-01)
- Epifania (01-06)
- Semana Santa - Jueves Santo (variável)
- Semana Santa - Viernes Santo (variável)
- Día del Trabajo (05-01)
- Independencia de Colombia (07-20)
- Batalla de Boyacá (08-07)
- Día de la Raza (10-12)
- Todos los Santos (11-01)
- La Inmaculada Concepción (12-08)
- Navidad (12-25)

## Como Usar

### Carregar Rules no Banco
As rules são lidas dinamicamente da tabela `jurisdiction_rule` pelo código service.ts. Para popular o banco:

```sql
-- Exemplo de inserção a partir do jurisdiction_rule.json
INSERT INTO jurisdiction_rule (country_code, rule_key, rule_value, source_ref, valid_from) VALUES
('CO', 'coefficient_sum_tolerance', '{"tolerance": 0, "description": "Soma exata 100%, sem tolerancia"}'::jsonb, 'M1-impl', current_date),
('CO', 'coefficient_zero_invalid', '{"description": "Coeficiente zero invalido. Validacao em duas camadas"}'::jsonb, 'M1-impl', current_date),
-- ... mais rules
;
```

### Adicionar Novo País
1. `cp -r country_packs/CO country_packs/MX`
2. Editar arquivos em `country_packs/MX/` para valores mexicanos
3. Carregar rules no banco via migration/seed
4. Zero alterações no código core necessárias

### Padrão para Desenvolvedores
- Nunca adicione `if (country === 'CO')` no código core
- Todas as variações vêm dos country packs + tabela `jurisdiction_rule`
- O código lê dinamicamente: `getJurisdictionRule(countryCode, ruleKey)`
- Fallback para tolerância 0 quando rules não disponíveis

### Testing
- 3390 testes passam (sem regressão)
- T-8 a T-11 (spec-only) funcionam com fallback para tolerância 0
- Novos países podem ser adicionados sem modificar testes core
