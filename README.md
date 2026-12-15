# GestiaPH

Plataforma **SaaS multi-tenant** con **IA** para **copropiedades** — **mercado inicial: Colombia** (propiedad horizontal, portería, PQRS, IoT/MQTT).

*Gestión inteligente para tu copropiedad.*

- Produto e copy ao usuário: **español (Colombia)** — ver [docs/product/mercado-inicial-colombia.md](docs/product/mercado-inicial-colombia.md).
- Marca: [docs/product/marca-gestiaph.md](docs/product/marca-gestiaph.md).

## Repositório

| Área | Caminho |
| --- | --- |
| API (Bun + Elysia) | `apps/api/` |
| Web (Vite + React SPA) | `apps/web/` |
| Marketing (Astro) | `apps/marketing/` |
| Contratos compartilhados (Zod) | `packages/contracts/` |
| Plugin OpenBot | `packages/openbot-plugin/` |
| Infraestrutura (Compose, ArgoCD, OpenTofu, edge) | `infra/` |
| Compose local | `compose.yaml` |
| Documentação versionada | `docs/` |
| Conhecimento OKF (local, gitignored) | `brain/` via `bun run brain:bootstrap` |
| Grafo de código (local) | `.graphify/out/` via Graphify |

**Remoto:** `https://github.com/jcafeitosa/GestiaPH`.

## Início rápido (local)

Pré-requisitos: **Bun** (`packageManager: bun@1.4.5` no `package.json`),
**Docker** com Compose e, só para o Graphify (índice de código dos agentes,
opcional para ver o produto), **Python ≥ 3.10**.

```bash
cp .env.example .env
```

Edite o `.env` — sem estes valores o Compose não sobe:

0. `APP_ENV=development`: o exemplo vem `production` de propósito (falha
   fechada, #454 — copiar o exemplo para um ambiente real nunca abre o
   modo dev). Para o stack local, mude para `development` de forma
   deliberada; nessa máquina local pode também ligar
   `STAFF_PII_ALLOW_DEV_KEY=1` e `VENDOR_BID_SEAL_ALLOW_DEV_KEY=1` (chaves
   fixas de desenvolvimento, nunca fora da máquina local).
1. `BETTER_AUTH_SECRET`: gere com `openssl rand -base64 32` (o exemplo vem
   vazio e o `compose.yaml` exige valor não-vazio).
2. As senhas de Postgres: `POSTGRES_PASSWORD`, `POSTGRES_OWNER_PASSWORD`,
   `POSTGRES_RELAY_PASSWORD` e `POSTGRES_API_PASSWORD` — e as **mesmas**
   senhas embutidas em `DATABASE_URL` e `MIGRATE_DATABASE_URL`. Ajuste
   todas ou nenhuma: trocar só uma quebra a conexão da API/migração.

```bash
bun install            # postinstall instala o Graphify (Python ≥ 3.10); opcional p/ ver o produto
docker compose up -d --build
curl -s http://127.0.0.1:3000/health
```

### Perfil opcional `realtime` (LiveKit + SeaweedFS)

O perfil `realtime` monta `infra/seaweedfs/secrets/s3.json` como configuração somente leitura do SeaweedFS. Antes de ativá-lo, configure no `.env` local os valores de `RECORDING_S3_*` necessários ao Compose; o gerador também requer `RECORDING_S3_ACCESS_KEY` e `RECORDING_S3_SECRET_KEY`. Não inclua `.env` nem credenciais reais no repositório.

Pré-requisitos: Python 3 disponível como `python3` no `PATH` e um checkout local privado, não gravável por usuários não confiáveis. Mantenha também `infra/seaweedfs/` não gravável por esses usuários; o gerador restringe `secrets/` a `0700` e o JSON a `0600`, mas as verificações de symlink não eliminam todas as corridas em checkouts compartilhados.

Gere o arquivo explicitamente antes de iniciar os serviços do perfil:

```bash
./infra/seaweedfs/gen-s3-config.sh
docker compose --profile realtime up -d
```

| Serviço | URL local |
| --- | --- |
| API | http://127.0.0.1:3000 |
| Portal web (`apps/web`) | http://127.0.0.1:8080 |
| Site público (`apps/marketing`) | http://127.0.0.1:4321 |

### Seed demo e logins

```bash
SEED_DEV_PASSWORD='<senha com ≥12 caracteres>' bun run --cwd apps/api seed
```

A senha do seed é a senha de todos os usuários demo. Logins por persona e
o que cada um vê: [docs/demo/seed-y-usuarios.md](docs/demo/seed-y-usuarios.md);
roteiro de demonstração: [docs/demo/guion-demo.md](docs/demo/guion-demo.md).
Implantação em cliente: [docs/implantacion/README.md](docs/implantacion/README.md).

### O que é essencial × opcional

O `docker compose up` padrão sobe Postgres, API, web e marketing — é o
suficiente para ver o produto. Profiles opcionais (`COMPOSE_PROFILES`):
`realtime` (LiveKit/MQTT/objetos), `access` (RADIUS), `edge` e `analytics`.
Sem profile, citofonía/hardware e analytics não sobem — por desenho, não
por erro.

### Troubleshooting curto

- **Porta ocupada** (3000/8080/4321/5432): pare o processo dono ou troque
  `API_PORT`/`WEB_PORT`/`SITE_PORT`/`POSTGRES_PORT` no `.env`.
- **Volume antigo de Postgres**: se você trocou senhas com volume já
  criado, o banco mantém as senhas antigas e a API não conecta. Reset
  local (apaga os dados locais): `docker compose down -v` e suba de novo.
- **Parar sem apagar**: `docker compose down`.
- `open <url>` é macOS; em qualquer sistema, abra a URL da tabela acima.

## Versionamento e releases

- **SemVer** no `package.json` raiz; **Release Please** abre PR de release e tag `v*`.
- **CHANGELOG.md** mantido pelo bot de release.
- Detalhes: [docs/ops/versioning-and-updates.md](docs/ops/versioning-and-updates.md).

## Updates automáticos

- **Renovate** (`renovate.json5`): dependências Node, Docker e GitHub Actions.
- Instalar a app [Mend Renovate](https://github.com/apps/renovate) no repositório GitHub.

## Agentes

[AGENTS.md](AGENTS.md) — OpenKnowledge, Graphify, stacks latest, mercado Colombia.# CI trigger
