# Política de segurança

## Reportar uma vulnerabilidade

Não abra issue pública com detalhes exploráveis. Reporte de forma privada:

1. GitHub → **Security → Report a vulnerability** (private vulnerability
   reporting), se estiver habilitado no repositório; ou
2. contato direto com o mantenedor (@jcafeitosa), sem publicar o detalhe
   explorável em canal público.

Inclua: onde está o problema (arquivo/rota/módulo), impacto, passos de
reprodução com dados sintéticos e, se tiver, sugestão de correção. Nunca
inclua segredo real, dado pessoal de residente ou dump de banco no reporte.

## Escopo

- Código deste repositório (API, web, marketing, contratos, infra como código).
- Isolamento multi-tenant (RLS) é prioridade máxima: qualquer caminho que
  leia ou escreva dado de outra copropiedad é vulnerabilidade crítica.
- Fora de escopo: engenharia social, DoS volumétrico, vulnerabilidade em
  dependência sem caminho explorável no GestiaPH (reporte upstream e avise).

## Versões suportadas

Só a branch `main` recebe correções de segurança. Não há branches de
suporte de longo prazo neste estágio do projeto.

## Processo

O mantenedor confirma o recebimento, avalia impacto e corrige na `main`
com teste de regressão quando aplicável. Divulgação pública só depois da
correção estar na `main`. Pesquisa de boa-fé, sem acessar dado de terceiros
e sem degradar o serviço, não será tratada como abuso.

## Referências internas

Índice da lente de segurança: [docs/seguranca/README.md](docs/seguranca/README.md).
