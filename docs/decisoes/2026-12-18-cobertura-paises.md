# Cobertura de países das specs de módulo (2026-12-18)

Documento único de fonte e detalhes do bloco "Cobertura de países" das specs em `docs/specs/modulos/`. O bloco das specs só traz a lista e aponta para cá.

## 1. Alcance

| País | Situação |
| --- | --- |
| `CO` | No alcance. Mercado inicial. |
| `AR`, `CL`, `PY`, `UY`, `MX` | No alcance previsto. Nenhum está liberado. |
| `BR` | Fora do sistema ([D-O1](../archive/2026-12/programa/decisoes-do-dono-2026-12-09.md)). |
| `BO`, `EC`, `PE`, `VE` | Fora desta rodada. |

## 2. Fonte

- O PR #1156 descreve a origem de duas formas, e o repositório não permite escolher uma:
  - commit `2bb6e97c8`: decisão do dono por voz em 2026-12-18;
  - commit `61718d696` (só na M1): registro do CTO de 2026-12-18, fora do repositório.
- Nos dois casos, não há registro escrito do dono no repositório. Confirmação escrita e ID de decisão: pendentes do dono.
- D-J1 (modelo núcleo + pacote + adaptadores) e D-J2 (ordem de países após `CO`) são outras decisões e continuam `pendente CEO` em [multi-pais-nucleo-y-adaptadores.md](../architecture/multi-pais-nucleo-y-adaptadores.md) §9. Esta lista não fixa a ordem. Os exemplos de países daquele documento (§1 e D-J2) são anteriores a ela e citam `PE` e `EC`.

## 3. Regra legal e fiscal fora da Colômbia

Regra legal, fiscal, de prazo, de consentimento, de documento e autoridade de proteção de dados de `AR`, `CL`, `PY`, `UY` e `MX`: **[PENDENTE-ASESOR]**. Valor que já esteja em `country_packs/<CC>/` desses países não é regra validada: nenhuma regra dos cinco traz `source_ref`.

Estar na lista não libera o país. As condições para um país virar `ativo` estão em [multi-pais-nucleo-y-adaptadores.md](../architecture/multi-pais-nucleo-y-adaptadores.md) §4.

## 4. O que existe no repositório

| País | Arquivos JSON | Tipos em `document_types.json` | `data_protection.json` | Regras com `source_ref` / total |
| --- | --- | --- | --- | --- |
| `CO` | 10 | `CC`, `NIT`, `CE` | sim | 6/6 |
| `AR` | 9 | `DNI`, `CUIL`, `CUIT` | não | 0/4 |
| `CL` | 9 | `RUT` | não | 0/2 |
| `PY` | 9 | `CI`, `RUC` | não | 0/2 |
| `UY` | 9 | `CI`, `RUT` | não | 0/2 |
| `MX` | 10 | `RFC`, `CURP` | sim | 0/5 |

Para refazer a contagem (na raiz do repositório; imprime país, arquivos e `source_ref`/regras):

```bash
for c in CO AR CL PY UY MX; do
  echo "$c $(ls country_packs/$c/*.json | wc -l) $(grep -c '"source_ref"' country_packs/$c/jurisdiction_rule.json)/$(grep -c '"rule_key"' country_packs/$c/jurisdiction_rule.json)"
done
```

| Fato | Evidência |
| --- | --- |
| O código da API não lê `country_packs/` | `git grep -n "country_packs" -- apps packages` não retorna nada |
| M24 só tem pacote `CO`; outro país falha fechado | `apps/api/src/modules/proveedores/domain/country-pack.ts` (`COUNTRY_PACKS`, `countryPackFor`) |
| M44 só aceita `CO` | `apps/api/src/modules/obligations/domain.ts` (`unsupported_country`) |

## 5. Regra de manutenção

- O bloco é idêntico em todas as specs que o têm, com uma ocorrência por arquivo. Mudança de fonte, país ou detalhe entra aqui; o bloco só muda se a lista mudar.
- Particularidade de país de um módulo fica no corpo da spec desse módulo, não no bloco.
