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

```bash
cp .env.example .env
# Ajuste POSTGRES_PASSWORD no .env

bun install          # Graphify: exige Python ≥ 3.10 (macOS: `brew install python@3.12`)
bun run brain:bootstrap   # opcional: cópia inicial de brain/ para OpenKnowledge

docker compose up -d --build
curl -s http://127.0.0.1:3000/health
open http://127.0.0.1:8080   # portal web (apps/web)
open http://127.0.0.1:4321   # site público (apps/marketing)
```

### Perfil opcional `realtime` (LiveKit + SeaweedFS)

O perfil `realtime` monta `infra/seaweedfs/secrets/s3.json` como configuração somente leitura do SeaweedFS. Antes de ativá-lo, configure no `.env` local os valores de `RECORDING_S3_*` necessários ao Compose; o gerador também requer `RECORDING_S3_ACCESS_KEY` e `RECORDING_S3_SECRET_KEY`. Não inclua `.env` nem credenciais reais no repositório.

Pré-requisitos: Python 3 disponível como `python3` no `PATH` e um checkout local privado, não gravável por usuários não confiáveis. Mantenha também `infra/seaweedfs/` não gravável por esses usuários; o gerador restringe `secrets/` a `0700` e o JSON a `0600`, mas as verificações de symlink não eliminam todas as corridas em checkouts compartilhados.

Gere o arquivo explicitamente antes de iniciar os serviços do perfil:

```bash
./infra/seaweedfs/gen-s3-config.sh
docker compose --profile realtime up -d
```

## Versionamento e releases

- **SemVer** no `package.json` raiz; **Release Please** abre PR de release e tag `v*`.
- **CHANGELOG.md** mantido pelo bot de release.
- Detalhes: [docs/ops/versioning-and-updates.md](docs/ops/versioning-and-updates.md).

## Updates automáticos

- **Renovate** (`renovate.json5`): dependências Node, Docker e GitHub Actions.
- Instalar a app [Mend Renovate](https://github.com/apps/renovate) no repositório GitHub.

## Agentes

[AGENTS.md](AGENTS.md) — OpenKnowledge, Graphify, stacks latest, mercado Colombia.