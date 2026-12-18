# GestiaPH — Sistema de check-points QR por equipe

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/checkpoints/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Decisão vigente D19:** QR é o padrão mais simples, NFC também vale, e a leitura nos dois casos é pelo app da plataforma (offline, PIN sem email).


Ordem do Julio (2026-12-12 13:06 -05): ao configurar um condomínio, cada
edifício recebe QR-code em todos os pontos verificáveis, identificados por
equipe — serviços gerais, segurança "e assim por diante". Pensado, desenhado,
planejado e documentado como spec executável, no padrão da manutenção
preventiva. Times sob a Lume no centro, C assinando cada frente.

## Entregas
- `01-catalogo-pontos-por-equipe.md` — System Designer C + FDE C
- `02-desenho-integracoes-spec.md` — Architect + Database + Security + Integrations/API C
- `03-implantacao-fde-normas.md` — FDE C, revisão Security C
- Backlog atualizado: `../blueprint/06-backlog-ondas.md` (B2.12 ampliado + seção check-points)

## Números crus
```
Tipos de ponto catalogados   95 (ASE 13 · SEG 16 · MAN 22 · POR 9 · JAR 7 · PIS 7 · ADM 9 · SST 12)
Conjunto-tipo catálogo       2 torres × 10 pisos, 80 unidades → 173 placas, 356 atribuições
                             (≈2,1 checklists/placa), ≈163 leituras/dia, ≈4,1 h verificação/dia
Conjunto-tipo FDE (essencial) 2 torres, 192 unidades → 46 pontos físicos (~18 críticos de ronda)
Etiquetagem                  4–6 min/ponto; essencial = 3–4,5 h uma pessoa / uma manhã em dupla
Materiais (uma vez)          COP ~440–680 mil/conjunto (QR vinilo ~$660/un lote, NFC $1.500/un)
Hoje no código               0% rondas/QR de campo (só work_task manual "Ronda nocturna")
Desenho                      10 tabelas, 12 contratos Zod, ~30 rotas, 7 contextos
Épicos                       8 (E-CP-1..8), ~17 sem-equipe; corte vendável E-CP-1+2+3 = 7 sem
Fluxo do trabalhador         <30 s/ponto (meta 15–20 s), offline-first, PIN sem email
```

## Reconciliação de contagem (decisão do centro)
As frentes contaram em níveis diferentes, e os dois estão certos: o catálogo
(01) é o **nível completo** — placa em cada hall/escadaria de piso, 173 placas
no conjunto-tipo; o FDE (03) é o **nível essencial** de implantação — 46 pontos
físicos com os críticos de ronda, sem etiquetar piso a piso. O provisionamento
oferece os dois níveis na configuração do conjunto (essencial primeiro,
completo quando a operação amadurecer), gerados da mesma árvore espacial. O
seed demo (~64 pontos) fica entre os dois como conjunto-tipo de demonstração.

## Enquadramento
Sem módulo novo: estende **M21 Seguridad**, dono já decidido de
rondas/checkpoints (épico B2.12), com motor único por `purpose`
(vigilancia/aseo/inspeccion/mantenimiento) consumido por workforce M52,
manutenção M11, fornecedores M24 e portería M3. **Um QR físico, vários
checklists por equipe** — a placa do hall serve aseo, segurança e SG-SST; e
**o QR do ativo é o mesmo** da manutenção preventiva (extintor, câmera,
ascensor não duplicam placa nem objeto). 50/95 tipos reusam ativo/sistema/zona
existente; 45 são ponto puro de presença/inspeção. Check-point não substitui
certificação legal. Bloqueio nomeado: papel `vigilancia` ainda não existe em
`roles.ts` nem no catálogo workforce.

## Desenho em uma frase
Provisionar da estrutura (torres, andares, áreas, ativos) com aprovação humana,
etiqueta QR opaca assinada sem dado sensível (NFC como credencial irmã onde QR
falha: noite, luvas, mão molhada), ativação por leitura de instalação com foto,
rondas por equipe/turno com janela e tolerância, leitura offline sincronizada
sem rejeitar (válida/duplicada/fora de janela/suspeita), ocorrência virando
ordem de trabalho, incidente ou PQRS, ponto não visitado escalando supervisor →
administrador → fila L1 da administradora, com alerta M74 via Baileys.

Anti-fraude **proporcional**: assinatura do QR, sessão pessoal, sequência e
tempo mínimo entre pontos, checklist curto, foto condicional/amostral,
geolocalização só em perímetro externo, verificação cruzada com câmera/IoT.
Sem biometria, sem trilha contínua, nenhuma sanção ou glosa automática — dado
de ronda é indício com justificativa em 48h, não sentença (Ley 1581, direito
trabalhista CO, SuperVigilancia/minuta com ressalva de validação jurídica da
minuta digital antes de vender validade; piloto roda papel+digital 30 dias).

## Integração total
Manutenção preventiva e certificações (leitura alimenta plano; inspeção mensal
e recarga anual do extintor leem o mesmo código), workforce/escalas,
fornecedores de vigilância/aseo prestando contas com cláusula de cumprimento e
pacote de evidência para glosa/renovação, contratos/SLA, M74 Baileys, portería,
SG-SST M76 (inspeções planeadas, brigada, DEA, punto de encuentro), seguros,
relatório de 1 página para o consejo, L1 multi-conjunto, plataforma, IoT/câmeras
e audit hash-chain. Residente e profissional-residente sem acesso a ronda;
leitura de residente no QR do hall → PQRS fica como assignment futuro sem placa
nova (decisão do Julio para Onda 1 ou depois; NFC no piloto idem — o desenho
suporta os dois sem retrabalho).

## Implantação (FDE)
Etiquetagem em dupla (administrador + supervisor do fornecedor), reposição de
20% em estoque no conjunto, código curto digitável se a placa danificar, semana
1 em modo aprendizagem sem glosa, 8 quebras prováveis mapeadas com mitigação e
6 critérios de aceite do piloto de 30 dias (≥90% dos pontos na semana 4,
mediana ≤30 s, zero registro fora de turno). Diferencial: na paridade, só a
Munily anuncia rondas QR/NFC — igualar é o mínimo; ganhamos em ponto multi-uso
por equipe, contrato/glosa, fila L1 multi-conjunto e offline com PIN.

Migration em 2 fatias na fila viva, sem slot prometido; regra C
`TO gestiaph_app` em toda policy nova.


## Anexos publicados

- [01-catalogo-pontos-por-equipe.md](01-catalogo-pontos-por-equipe.md)
- [02-desenho-integracoes-spec.md](02-desenho-integracoes-spec.md)
- [03-implantacao-fde-normas.md](03-implantacao-fde-normas.md)
