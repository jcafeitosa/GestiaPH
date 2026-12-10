# Análise: módulos de receita do condomínio a partir de espaços e recursos internos

Status: análise de cobertura (docs-only). Data de referência: branch `docs/module-readiness` @ `6ed80b1`.
Escopo: receitas que o **condomínio** (copropiedad) obtém com seus espaços e recursos. Receita da própria GestiaPH (licença SaaS, comissões de plataforma) fica fora.
Jurisdição: `CO` (fase atual). Regras jurídicas de destino de receitas e de limites de cobrança são `[PENDENTE-ASESOR]`.

## Resposta curta

**Não.** A plataforma não tem todos os módulos de receita. Há cobertura parcial para zonas comuns e cobrança, e cobertura planejada mas bloqueada por gates para mídia e marketplace. Quatro fontes de receita não têm módulo: aluguel de vagas de estacionamento, locação de bens comuns a terceiros, rendimentos de fundos e receitas de serviços extras (com exceção das multas, que estão em M25 sem código).

## Mapa

| # | Fonte de receita (condomínio) | Módulo(s) hoje | Estado de evidência | Preparação | Lacuna |
|---|---|---|---|---|---|
| R1 | Aluguel de zonas comuns a residentes (salão, BBQ, piscina, quadra) com depósito ou taxa | M7 Reservas; cobrança via M8/M9 | `fixture` (M7); cobrança não existe | `bloqueado` (M7 D-1, G-PAY, G-FISC) | Tarifa e depósito não definidos (M7 RN-12, RN-13). Sem tarifário por espaço. |
| R2 | Aluguel de vagas de estacionamento (vagas extras, vagas de visitante pagas) | Só `unit_type = parqueadero` em M1 (`M1-directorio.md`, tabela `unit`); "Parqueadero visitante" listado como `M7 ext.` (`docs/programa/catalogo-modulos.md:236`) | `spec-only` | não definido | **Sem módulo.** Sem contrato de vaga, sem cobrança, sem rotatividade. |
| R3 | Locação de bens comuns a terceiros (locais, antenas de telefonia, terraço, depósitos, cuartos) | Só menção: M32 "anexar ingresos arriendo locales comunes" (`docs/product/modulo-copropiedad-mixta-centro-comercial.md:40`); contrato de locação via M22/M16 | `spec-only` | não definido | **Sem módulo.** Falta contrato de locação com reajuste, cobrança recorrente e lançamento contábil de receita (M13). O próprio documento diz que GestiaPH não substitui o contrato de locação (`:49`). |
| R4 | Publicidade em pantallas e cartelaria das áreas comuns | M20 Medios indoor; M29 Ads (comissão GestiaPH) | `spec-only` (M20 sem código; `packages/contracts` e `apps/web` sem tela) | `bloqueado` (G-MEDIA `abierto`, G-ADS `abierto`) | Venda de "ingresos por pantallas" bloqueada (`critico-consolidado.md:42`). Publicidade de terceiros fora da v1 (`M20-medios-indoor.md:73`). Não há regra de repasse ao condomínio. |
| R5 | Patrocínio de parceiros e marketplace (comissão ou repasse) | M27 Vitrine; M28; M30 Parceiros (`catalogo-modulos.md:274-286`) | `spec-only`; `docs/product/modulo-catalogo-parceiros-app.md:84` prevê "comisión" | `bloqueado` (G-ADS, G-MARKETPLACE) | Não está definido se a comissão vai ao condomínio ou só à GestiaPH. Decisão de produto pendente (CEO + CFO). |
| R6 | Multas e penalidades (convivência, reservas no-show, mudanças) | M25 Convivência (multas via acta); M7 RN-12; M18 | M25 `spec-only`, sem rota (`M25-convivencia.md:2`) | `bloqueado` | Não há tabela de tarifa de multa. Destino da receita (fundo ou caixa geral) é `[PENDENTE-ASESOR]`. |
| R7 | Juros de mora sobre cotas em atraso | M8 Cartera | `spec-only` | `bloqueado` (faixas de mora em conflito: M8 "31 dias = mora" vs 1–30/31–60/61–90, `D-2` do M8) | Teto de juros e forma de cálculo `[PENDENTE-ASESOR]`. Não é receita nova, é recuperação. |
| R8 | Rendimentos de fundos de reserva e aplicações financeiras | M45 Tesouraria (stub) | `spec-only` (stub) | não definido | **Sem módulo.** M45 diz "inversiones, fondos de reserva no definidos" (`M45-tesoreria-consejo.md:15,60`). Regra de aplicação de excedentes é `[PENDENTE-ASESOR]`. |
| R9 | Serviços extras pagos (lavanderia, academia com cota, mudança, guarda de bens, reciclagem) | Nenhum; M18 cobra mudança? Não definido | `spec-only` | não definido | **Sem módulo** para serviços recorrentes com cota (academia, lavanderia). |
| R10 | Comissões de corretagem de seguros coletivos | M26 Seguros (`docs/specs/modulos/M26-seguros.md`; `docs/product/modulo-seguros-riesgos.md`) | `spec-only` | não definido | Modelo de comissão não definido na spec. Possível conflito de interesse (M34). |
| R11 | Energia, telecom, painéis solares, venda de reciclagem | Nenhum | — | — | **Sem módulo.** Só relevante se o condomínio tiver esses ativos (M23 cobre inventário, não contrato de energia). |

Receita já coberta sem lacuna de módulo: **R12 cotas ordinárias e extraordinárias** (M8 Cartera, M9 Pagos). Está em `spec-only` e bloqueada por G-TENANT, G-PAY e G-FISC, mas o módulo existe.

## Lacunas de módulo: specs provisórias (pedido do usuário)

O usuário pediu módulos para serviços de receita extra. Três specs foram criadas com ID **provisório**, porque IDs M1–M48 estão em conflito (ver `docs/specs/modulos/README.md`). Criação depende de D-R1 (ID e aprovação do CEO).

| Exemplo do pedido | Módulo proposto | Lacunas cobertas | Liga a |
|---|---|---|---|
| Minimercado, lavanderia, vending, bebedouro, smart lockers | **M49 Concesiones y autoservicio** (`docs/specs/modulos/M49-concesiones-autoservicio.md`) | R9 parcial; receita de concessão de área comum | M4 (lockers), M8, M9, M26, M45 |
| Antenas 5G, eletropostos, solar | **M50 Infraestructura, energía y telecom** (`docs/specs/modulos/M50-infraestructura-energia-telecom.md`) | R11 | M23, M16, M8, M26, M45 |
| Mídia indoor, empenas e fachadas | M20 (existente, `docs/specs/modulos/M20-medios-indoor.md`); empenas como extensão de M20 (D-n) | R4 | M29, asesor (licença municipal) |
| Coworking, vagas extras, hobby boxes | **M51 Locación de espacios ociosos** (`docs/specs/modulos/M51-locacion-espacios-ociosos.md`) | R2, R3 | M7, M8, M9, M16, M13 |

Marcadas em cada spec como `[PENDIENTE-ASESOR]`: percentuais de 5–15% (fonte: pedido, não validada para Colômbia), regimento de bem comum, regulação de telecom, energia e urbanismo. Destinos de receita seguem em D-R2.

R4, R5 e R10 já têm módulo planejado e dependem de gates e de decisão de destino de receita.

## Decisões pendentes (dono)

| D | Pergunta | Dono |
|---|---|---|
| D-R1 | Aprovar as três propostas de módulo acima, ou tratar R2/R3 como extensão de M7/M8? | CEO + CTO |
| D-R2 | Destino da receita de locação de bens comuns e de multas: fundo do condomínio, caixa geral ou rateio? Limites legais por país. | asesor (Ley 675 CO) + CFO |
| D-R3 | Comissão de marketplace e de mídia: parte do condomínio ou só GestiaPH? Como ela aparece na prestação de contas (M32)? | CEO + CFO + CCO |
| D-R4 | Tarifas, depósitos e multas de reserva: tabela por espaço, quem aprova. Ligado a D-1 do M7. | CEO + CFO |
| D-R5 | Aplicação de rendimentos de fundos de reserva. | asesor + CFO |
| D-R6 | Comissão de seguros coletivos e conflito de interesse. | asesor + CCS + Compliance (M34) |

## Perguntas ao asesor externo (sem parecer)

1. Ley 675 de 2001: receitas de bens e zonas comuns (locação, antenas, vagas, publicidade) entram no fundo ordinário? Podem reduzir a cota?
2. Limites de juros de mora e de multas por reglamento de PH, e forma de cálculo.
3. Aplicação de excedentes e rendimentos de fundos de reserva.
4. Contrato de locação de bem comum: exigências de forma, registro e prazos.

## Próximos passos

- Enviar esta análise e as specs M49–M51 ao CEO e ao CFO para D-R1…D-R6.
- Criação definitiva de ID depende de D-R1. Specs ficam `bloqueado` até lá.
- Incluir as perguntas 1–4 em `docs/programa/gates/` como pendência do asesor, sem parecer.
- Atualizar `docs/specs/README.md` quando as decisões forem tomadas.

## Verificação

- Evidências com `path:line` conferidas por leitura direta (grep) nesta análise.
- Nenhum código foi alterado. Este arquivo é documentação.
