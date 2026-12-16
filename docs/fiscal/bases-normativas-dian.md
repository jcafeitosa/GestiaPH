# Bases normativas DIAN: auditoria de citações (RF-127, issue #399)

- Data da verificação: 2026-12-16
- Escopo: citações de normas DIAN em `docs/specs`, `docs/engineering`, `docs/fiscal`, `docs/architecture` e `docs/integrations`. Pastas `docs/archive` ficam de fora.
- Método: texto da norma lido no normograma oficial da DIAN (`normograma.dian.gov.co/dian/compilacion/docs/`), com título, data, nota de vigência e artigo de compilação conferidos. Onde a busca em fonte secundária apareceu, está marcada como não verificada.
- Limite: isto é auditoria de citação, não interpretação jurídica. Aplicabilidade a PH, prazos legais e obrigações ficam com o asesor (`[PENDENTE-ASESOR]`).
- Não altera specs. As correções de texto ficam para um PR seguinte, a pedido.

## 1. Resumo

| # | Base citada | Onde está no repo | Situação oficial | Ação proposta |
|---|---|---|---|---|
| A1 | Resolução DIAN 000015 de 2021 (RADIAN) | `docs/specs/modulos/M13-fiscal-contabilidad.md:352` | **Derogada** pelo art. 36 da Resolução 85 de 2022 | Trocar a citação para a Res. 85/2022 |
| A2 | Resolução DIAN 000162 de 2023 (exógena) | `docs/specs/modulos/M13-fiscal-contabilidad.md:351` | Vigente, indefinida. Modificada pela Res. 188/2024 | Citar "modificada pela Res. 188/2024" |
| A3 | Resolução DIAN 000167 de 2021 (documento soporte) | `docs/specs/modulos/M13-fiscal-contabilidad.md:350` | Vigente. Compilada na Res. 227/2025 (arts. 1.5.2.2.x) | Sem correção de número; conferir só a menção a 1.5.2.2.x quando a spec for editada |
| A4 | Retenção de 10 anos de XML/PDF/CUFE | `M13-fiscal-contabilidad.md:121` (RN-13), `:353`; `docs/architecture/adr/ADR-003-dian-strategy.md:15` | Não localizada nos textos da Res. 165/2023, 167/2021 e 227/2025 (busca por termo, sem resultado) | Manter como regra interna. Base legal com o asesor (Q-3) |
| A5 | Resolução DIAN 000165 de 2023 (sistema de factura electrónica) | `docs/fiscal/dian-facturador-gratuito.md:14` (F3) | Vigente. Modificada pelas Res. 189/2024 e 202/2025 | Citar com as modificações |
| A6 | Resolução DIAN 000042 de 2020 | `docs/fiscal/dian-facturador-gratuito.md:117` (F7, cópia secundária) | Revogada no tema pela Res. 165/2023 (considerandos e art. 68, transitoriedade) | Marcar como histórica |
| A7 | "Exógena sem norma" (CFO-P1-3) | `docs/engineering/integracion-dian-mapa-completo.md:95`; `M13-fiscal-contabilidad.md:371` | **Afirmação desatualizada**: a lista de formatos está no texto da Res. 162/2023 (art. 66), com menções aos formatos 1001, 1035 e 2276 | Trocar "paridade SIPHO" pela referência à Res. 162/2023 |
| A8 | "RADIAN sem fonte" (CFO-P1-4) | `docs/engineering/dian-radian-recepcion-fe.md:11` | Sem número de norma no texto do doc | Acrescentar a Res. 85/2022 como fonte |

## 2. Detalhe por norma

### A1. Resolução DIAN 000015 de 2021 (RADIAN) (`M13-fiscal-contabilidad.md:352`)

- O texto da Res. 15/2021 (DO 51.585, 11/02/2021) traz a nota "Resolución derogada por el artículo 36 de la Resolución 85 de 2022".
- Art. 36 da Res. 85/2022: "deroga la Resolución número 00 0015 del 11 de febrero de 2021".
- Fonte oficial: [Res. 15/2021](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0015_2021.htm), [Res. 85/2022](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0085_2022.htm) (título: "Por la cual se desarrolla el registro de la factura electrónica de venta como título valor, se expide el anexo técnico correspondiente…", de 8 de abril de 2022).
- Efeito: M13:352 lê uma norma revogada como base vigente. Ação: citar a Res. 85/2022 e registrar a Res. 15/2021 como histórica.

### A2. Resolução DIAN 000162 de 2023 (exógena) (`M13-fiscal-contabilidad.md:351`)

- Título: "Por la cual…" de 31/10/2023. Texto com "vigencia indefinida hasta que no sea adicionada, modificada o derogada" e aplicação "desde o ano gravável 2024 e seguintes".
- A Res. 188/2024 (30/10/2024) "modifica y adiciona parcialmente la Resolución número 000162 del 31 de octubre de 2023". O texto da 162 cita a 188 em modificações.
- M13:351 cita só a 162/2023 e não menciona a 188/2024. Ação: acrescentar a modificação.
- Fonte oficial: [Res. 162/2023](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0162_2023.htm), [Res. 188/2024](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0188_2024.htm).
- Não verificado nesta rodada: se os formatos 1005–1012, 2275 e 2276 listados em M13:371 e em `integracion-dian-mapa-completo.md:95` batem com o art. 66 (já consolidado na Res. 227/2025 como art. 1.3.10.1). Vale checar antes de fechar M13-8.

### A3. Resolução DIAN 000167 de 2021 (documento soporte) (`M13-fiscal-contabilidad.md:350`)

- Título: "Por la cual se implementa y desarrolla en el sistema de facturación electrónica la funcionalidad del documento soporte en adquisiciones efectuadas a sujetos no obligados…", de 30/12/2021.
- Sem nota de derrogação no texto da 167/2021.
- A Res. 227/2025 compila o tema nos arts. 1.5.2.2.1 e seguintes. A nota de fonte do art. 1.5.2.2.5 diz "Artículo 6, Resolución 167 de 2021, modificado por el artículo 1 de la Resolución 488 de 2022". Isso confirma a menção à 488/2022 em M13:350.
- A revisão CFO-P1-2 diz que a regra "vale 165/2023". O texto oficial não confirma isso. A 167/2021 segue compilada na 227/2025. A relação entre 165 e 167 é interpretação e fica com o asesor.
- Fonte oficial: [Res. 167/2021](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0167_2021.htm), [Res. 227/2025](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0227_2025.htm) (título: "Por la cual se expide la resolución Única en Materia Tributaria, Aduanera y Cambiaria…", de 23/09/2025).

### A4. Retenção de 10 anos (`M13-fiscal-contabilidad.md:121`, `:353`; `ADR-003-dian-strategy.md:15`)

- Busquei "conservar … años" nos textos da Res. 165/2023, 167/2021 e 227/2025: sem resultado. Isso não prova que a norma não existe. Só mostra que não está nesses textos.
- Estado atual: a regra é técnica e interna (RN-13 já diz "regla interina técnica"). Não estou afirmando base legal.
- Ação: manter a regra interna. Levar a base legal ao asesor (Q-3, `[PENDENTE-ASESOR]`). Não citar artigo sem leitura da fonte.

### A5. Resolução DIAN 000165 de 2023 (`docs/fiscal/dian-facturador-gratuito.md:14`)

- Título: "Por la cual se desarrolla el sistema de facturación, los proveedores tecnológicos, se adopta la Versión 1.9 del Anexo Técnico…", de 01/11/2023.
- O texto oficial registra parágrafos adicionados pela Res. 189/2024 e pela Res. 202/2025.
- Fonte oficial: [Res. 165/2023](https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0165_2023.htm).
- Ação: citar "modificada pelas Res. 189/2024 e 202/2025".

### A6. Resolução DIAN 000042 de 2020 (`docs/fiscal/dian-facturador-gratuito.md:117`)

- Os considerandos da 165/2023 dizem que é preciso "derogar la Resolución número 00 0042 de 2020" para o tema. O art. 68 da 165/2023 trata da transitoriedade para processos em curso.
- A linha F7 é uma cópia secundária (Universidad Nacional). Ação: marcar como histórica e apontar a 165/2023 como vigente.

### A7 e A8. Afirmações de revisão (CFO-P1-3, CFO-P1-4)

- **Exógena "sem norma"**: o texto da Res. 162/2023 tem os formatos (art. 66, já compilado como art. 1.3.10.1; e menções aos formatos 1001, 1035 e 2276). A frase "paridade SIPHO" em `integracion-dian-mapa-completo.md:95` precisa de referência à norma.
- **RADIAN "sem fonte"**: `dian-radian-recepcion-fe.md` diz "según normativa vigente" sem número. Ação: incluir a Res. 85/2022 como fonte.

## 3. Não verificado nesta rodada

- Modificações posteriores da Res. 227/2025 (fonte secundária menciona a Res. 233/2025 e um ato de 2026; sem texto oficial lido).
- Número e data do Diário Oficial de cada norma (só o título e a data constam nos textos lidos).
- Aplicabilidade a PH, prazos e obrigações. Tudo isso é do asesor.

## 4. Fora deste documento

- `docs/desenhos/2026-12/` cita a Res. 167/2021 e a 165/2023 em notas de desenho (ex.: `autonomia/01-principio-legal-disciplinar.md:310`, `parcerias/02-catalogo-arranjos-legal-co.md:280`). Não entra no escopo do RF-127.
- Correções em M13 §9 (PR #1097) não foram tocadas.
