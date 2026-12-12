# SAC como canal único de contato — GestiaPH

> **Publicação:** desenho transversal datado (2026-12-12) em `docs/desenhos/2026-12/sac/`. Não é fonte de estado de módulo — estado/completude: [índice único](../../../modulos/README.md); spec vigente: `docs/specs/modulos/`; decisões: [registro D-n](../../../product/decisoes.md). Matriz de partes do ecossistema está no corpo/anexos; nenhuma parte é externa ao desenho.
>
> **Decisão vigente:** D21 é este desenho; canal WhatsApp só via Baileys (D6), número da administradora/condomínio, nunca pessoal. Spec do módulo: [M33](../../../specs/modulos/M33-sac.md) — estado/completude no [índice único](../../../modulos/README.md), não aqui.


Diretriz do Julio (2026-12-12 15:18 -05): todos os contatos entre residentes e condomínio, e entre condomínio e administradora, devem acontecer por meio do app via SAC. Complementos (15:20): todo contato iniciado pelo condomínio para os residentes gera registro no SAC sem exceção; transcrição de todos os diálogos de voz no registro. Desenho/documentação pronto para desenvolvimento — não implementação. Decisão registrada como **D21**.

Anexos: `01-regra-canais-jornada.md` (System Designer C + FDE C), `02-legal-privacidade-integracoes.md` (Security C + Integrations/API C), `03-enquadramento-spec-executavel.md` (Architect C + Database C + Design Patterns C).

## A regra D21

Todo contato residente↔condomínio e condomínio↔administradora nasce e vive no SAC do app, com protocolo, histórico append-only e SLA visível dos dois lados. Seis portas, uma conversa só: app/PWA, WhatsApp texto/nota de voz via Baileys (D6, opt-in, número da administradora/condomínio — nunca pessoal), email, telefone com agente TTS, QR/NFC no hall e presencial assistido. Quem não tem smartphone entra por telefone completo, PIN da unidade ou papel com protocolo, com métrica de paridade de SLA — o app é o registro único, não uma barreira.

Fora por natureza, sempre voltando como registro: emergência (protocola em até 2h), portería presencial (na hora), ato jurídico formal (1 dia útil), assembleia (vinculado à ata) e cobrança judicial (marco). Contato que chega fora do SAC é atendido sem punir o residente: atende, registra assistido, migra a conversa e fecha a torneira na origem.

**Saída sem exceção:** aviso, cobrança, comunicado e contato do agente de voz geram registro no SAC antes ou junto do envio, com protocolo, autor (humano ou agente), canal e conteúdo. O M74 é transporte; o SAC é o registro — job de saída sem `sac_record_id` é impossível por invariante testável, e envio bloqueado também registra. Comunicado em massa é um registro-mãe com entrega por unidade. Na cobrança, o conteúdo integral vive no SAC e o canal externo recebe payload seguro, sem saldo no WhatsApp (Ley 2300).

**Transcrição total:** toda conversa de voz — nota de voz, chamada, agente TTS, atendimento humano — entra transcrita, com áudio original vinculado, quem falou identificado sem voiceprint, aviso e consentimento, retenção e busca textual sob RLS. Erro de STT se corrige em camada, sem apagar o original; dado sensível falado é mascarado; áudio é mais restrito que a transcrição.

## Desenho

12 categorias com dono e módulo de destino; triagem do agente (faixa A), resposta automática só vigiada e com fonte, humano nomeado quando importa; SLA P0–P3 com escalada a 75%/100% sem zerar o relógio; tiers L0–L3; fila multi-conjunto da administradora sem cruzar RLS; consejo só em agregado (k≥5); satisfação que reabre; base de conhecimento versionada.

PQRS vive dentro do SAC sem perder o rito: SAC é atendimento com SLA operacional; PQRS (M5) é direito formal com radicado e prazo próprios — um gera o outro vinculado e fechar ticket nunca fecha PQRS. Prazos Ley 1755 (15/10/30 dias hábeis) adotados como piso de produto, com gate de asesor CO sobre a imposição à propiedad horizontal. O SAC recebe, instrui e notifica; nunca sanciona (comité concilia, sanção é da asamblea/consejo — Ley 675).

Privacidade: vizinho nunca vê; portería só a tarefa; consejo agregado e, quando decide, individual mascarado; plataforma sem conteúdo por rotina. Denúncia anônima com código e limites — não gera sanção sozinha e preserva a defesa do denunciado. Anti-retaliação como regra de sistema monitorada.

Integração: 21 linhas módulo × evento que abre/atualiza conversa × ganho por parte (cobrança M8, manutenção M11, reservas, portería, convivência, documentos, marketplace sob D20, ocupação, assembleia, M74). Resposta do SAC não é toque de cobrança nem consome cadência Ley 2300; contestação pausa régua e juros.

## Enquadramento e spec

Módulo sim, ID novo não: **M33 existente expandido** como canal único obrigatório (M79 proposto para ocupação/vínculos; próximo ID livre M80). Evidência do código: `sac_ticket` hoje tem 5 colunas, tier fixo L2, 1 rota de leitura e zero conversa/protocolo/SLA/tela do residente; PQRS existe sem requerente nem prazo. A proposta de um segundo motor de tickets foi recusada — estende-se o que existe.

Spec: 1 tabela estendida + 8 novas + 2 L0 + PQRS estendida, 100% RLS regra C; 11 contratos; 17 rotas; telas nos 7 contextos (profissional-residente fora do SAC do condomínio, fronteira D20); seed es-CO; 10 invariantes; testes cross-tenant/cross-role/por parte; migration em 5 fatias sem slot prometido. Matriz de 10–11 partes como gate de pronto. 10 pares de métricas sucesso×dano, com tolerância zero para envio órfão, cobrança em contestação, saldo no WhatsApp, retaliação e denunciante exposto. Gate jurídico G-SAC com 13 perguntas.

## Números crus

6 portas de entrada · 12 categorias · SLA P0–P3 · tiers L0–L3 · 5 exceções com retorno registrado · 21 integrações · matriz 10–11 partes · brainstorm 20 (8 entram, 4 com limite, 8 recusadas) · 11 contratos · 17 rotas · 10 invariantes · 6 épicos, **16 sem-equipe** (≈4 já contadas na cobertura, deduplicar ao publicar), **corte vendável 6 sem-equipe antecipado à Onda 1** — piloto sem canal oficial reproduz o WhatsApp informal que a diretriz proíbe · 0 contato fora do SAC · 0 voz sem transcrição · 0 número pessoal.


## Anexos publicados

- [01-regra-canais-jornada.md](01-regra-canais-jornada.md)
- [02-legal-privacidade-integracoes.md](02-legal-privacidade-integracoes.md)
- [03-enquadramento-spec-executavel.md](03-enquadramento-spec-executavel.md)
