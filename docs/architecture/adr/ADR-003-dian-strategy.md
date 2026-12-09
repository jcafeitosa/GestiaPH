# ADR-003: Estratégia facturación electrónica DIAN

**Status:** proposed  
**Data:** 2026-12-09

## Contexto

Producto promete DIAN nativo ([modulo-contabilidad-dian-niif.md](../../product/modulo-contabilidad-dian-niif.md)). Opções: PT certificado aliado vs desarrollo próprio de envio XML.

## Decisão (faseado)

- **Fase C2:** integração via **API de PT aliado** (contrato comercial) para habilitación sandbox; GestiaPH gera UBL, firma en vault, PT transmite.
- **Fase C4+:** reavalizar PT próprio se volume e time jurídico justificarem.
- Numeración y resolución por `coproperty_id`; cola de retry; armazenar XML + CUFE 10 años.

## Consequências

- (+) Time-to-market menor que certificação PT própria.
- (−) Margem e dependência de terceiro; SLA em contrato.
- (−) Marketing deve dizer “integrado DIAN” não “somos PT” até ADR revisado.

## Crítico (rodada 7)

- **Risco:** prometer emissão sem habilitación conjunto — gate G5 bloqueia GA fiscal.
- **Evidência:** PT parceiro não selecionado.
- **Decisão pendente:** shortlist 2 PTs CO — tarefa CEO/comercial.
- **Veredicto:** seguir design; **no-go** produção DIAN até G5.

## Referências

Nome canônico deste ADR: `ADR-003-dian-strategy.md`. Espelho opcional local: `brain/adr/ADR-003-dian-strategy.md` (não versionado; `npm run brain:bootstrap` quando autorizado).
