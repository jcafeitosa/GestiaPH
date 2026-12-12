# GestiaPH — Blueprint 07 · Registro único de decisões

## A. Só do Julio (recomendação do time + impacto)
| # | Decisão | Recomendação | Impacto se diferente |
|---|---|---|---|
| D1 | Planos/preço plataforma | Por unidad activa/mes c/ mínimo, trial 30d; attach transparente c/ teto incluído | Preço flat comprime margem (âncora CO 1.000–1.600/un/mês) |
| D2 | Assembleia incluída ou por evento | Híbrido: avulso não-cliente, incluída plano alto, à parte básico | Só incluída mata cunha; só evento mata retenção |
| D3 | Administradora no piloto | Sim, 3–10 conjuntos, agregado L1 por padrão (Ley 1581) | Sem administradora, L1 nasce sem validação |
| D4 | Comissão marketplace classe residente | ~~10–15% serviços~~ **supersedida em parte pela D20 (2026-12-12): sem pagamento a terceiro pelo app, comissão transacional é inviável — monetizar lead fee/assinatura; classe condomínio 0% sobre CxP** | Comissão alta espanta oferta; sem garantia, disputa vira churn |
| D5 | PWA vs nativo | PWA agora (Web Push+WhatsApp crítico), nativo pós-piloto c/ evidência | Nativo agora atrasa piloto e dobra shell |
| D6 | WhatsApp oficial/BSP/número | **DECIDIDO por Julio (2026-12-12): não usar WhatsApp oficial; usar a biblioteca não oficial Baileys** | Risco assumido: banimento do número e quebra por mudança do protocolo; mitigar com número da administradora/condomínio (nunca número pessoal), opt-in por finalidade (Ley 2300/1581), ritmo de envio conservador, sessão persistida e monitorada, fallback email/push/SMS e abstração de canal no M74 para trocar de provedor sem reescrever |
| D7 | PT DIAN | Piloto c/ manual declarado + negociar PT paralelo; assinar antes Onda 2 | Travar venda por FE zona comum; sem PT não fatura exploração |
| D8 | OCR/IA provedor | Decidir c/ amostra real piloto; sem treino c/ dado cliente, retenção curta | Demo fornecedor não prova fatura colombiana |
| D9 | Bre-B | Intent agnóstico já; Bre-B via provedor quando B2B amadurecer (FDE: confirmar pasarela por NIT no piloto) — **só para pagamentos do condomínio (D20); chave Bre-B de terceiro é só dado informado, sem trilho** | Trilho próprio agora = custo sem volume |
| D10 | Físico orquestrar vs executar | Orquestrar + marketplace verificado | Executar vigilância/aseo exige licenças/folha 24/7 |
| D11 | Folha/PILA | Externa (ADR-007) + export novedades; SG-SST entra M76 | Folha própria = regulado sem diferencial |
| D12 | Imobiliário/Airbnb | Fora do piloto; vitrine parceiros | Vira imobiliária/operadora |
| D13 | Cobrança por êxito | Parceiro jurídico/cobrança assistido, plataforma dona log/régua | Própria exige supervisão jurídica/volume |
| D14 | Ordem #659×#634 | #514→#659→#634 (slots confirmados; regra C imediata protege) | #634 antes atrasa M39 sem ganho (helper já corrigido B0.3) |
| D15 | M49–M52, épica M53, M56–58 piloto | M49–51 Onda 3, M52 Onda 2, M53 alertas Onda 2, M56 Onda 2/3, M58 pós-piloto | Antecipar receita sem núcleo = vitrine vazia |
| D16 | Break-glass escrita | Estreito, auditado, TTL; impersonation proibida (act-as leitura) | Sem break-glass, suporte trava; largo, vaza confiança |
| D17 | Verificação profissional | Manual assistida, sem exclusividade, validade c/ suspensão automática | Automática total falha documento colombiano |
| D18 | Export Siigo vs livro interno | Export/sync primeiro, livro interno Onda 2 coexistindo | Livro primeiro sem contador = não adoção |
| D19 | Check-points QR/NFC | **DECIDIDO por Julio (2026-12-12): QR é a forma mais simples e padrão; NFC também pode ser usado; nos dois casos o colaborador escaneia com o app da plataforma** | Leitura fora do app não conta como prova de ronda; app deve suportar QR e NFC desde o piloto, offline, com PIN sem email |
| D20 | Pagamentos no app | **DECIDIDO por Julio (2026-12-12 15:04/15:05): apenas os pagamentos do condomínio acontecem no app — cuota, fundos, taxas e demais valores devidos ao condomínio. Serviços de terceiros nunca (diarista, profissional classe residente, fornecedor do residente): sem modo habilitado nem configuração por condomínio; só campo de dados de pagamento do recebedor (Nequi, Daviplata, Bre-B, conta, QR), residente paga fora, registra comprovante, recebedor confirma** | Supersede F4 do M72 (diária pelo app), a parte transacional de D4 e o pagamento protegido/comissão do marketplace classe residente (blueprint 05, B3.1) — sinalizados para reconciliação; reabrir exige decisão nova + gate jurídico/financeiro |
| D21 | SAC canal único | **DECIDIDO por Julio (2026-12-12 15:18/15:20): todos os contatos residente↔condomínio e condomínio↔administradora acontecem pelo app via SAC, com protocolo, histórico e SLA; todo contato de saída do condomínio para residentes gera registro no SAC sem exceção (aviso, cobrança, comunicado, agente de voz), nascido antes ou junto do envio com autor/canal/conteúdo; toda conversa de voz entra transcrita com áudio vinculado e falante identificado** | M33 expandido, sem módulo novo; M74 é transporte, SAC é o registro; exceções por natureza (emergência, portería, ato jurídico, assembleia) voltam como registro; gate G-SAC antes de prometer validade |

## B. Técnicas decididas como ADR proposto (sênior, sem esperar Julio)
Detalhe em 02 §14 e 04 §0: tenant=copropiedad/administradora=vínculo; RLS regra C + helper + gate CI; adaptador atrás de porta, webhook=inbox, efeito=outbox M73; contrato Zod runtime; dinheiro inteiro idempotente; IA propõe/humano aprova/audit M34; BFF por shell antes motor M14; Postgres jobs piloto (Redis fora até volume); MCP próprio catálogo agentes, UI mock fora da nav; LiveKit próprio piloto; custo integração medido `integration_usage`; seed realista obrigatório; rotas/copy es-CO, código inglês; M40/M66 congelados; catálogo 77 módulos (M76 SG-SST, M77 cumplimiento, M78 ambiental, M41 nunca reusar).

## C. Gates de asesor (não do Julio, antes de prometer)
Voto virtual/poder assembleia, Ley 2300×cuotas, teto juros mora, retenções comissão marketplace, antecedentes/habeas data prestadores, responsabilidade plataforma na verificação, SARLAFT alcance. Norma municipal/regulamento = configuração por copropiedad.
