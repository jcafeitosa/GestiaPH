# GestiaPH

Plataforma **SaaS multi-tenant** con **IA** para **copropiedades** — **mercado inicial: Colombia** (propiedad horizontal, portería, PQRS, IoT/MQTT).

*Gestión inteligente para tu copropiedad.*

- Produto e copy ao usuário: **español (Colombia)** — ver [docs/product/mercado-inicial-colombia.md](docs/product/mercado-inicial-colombia.md).
- Marca: [docs/product/marca-gestiaph.md](docs/product/marca-gestiaph.md).

## Repositório

| Área | Caminho |
| --- | --- |
| API (Bun) | `apps/api/` |
| Web (nginx estático → evoluir para SPA) | `apps/web/` |
| Compose local | `compose.yaml` |
| Documentação versionada | `docs/` |
| Conhecimento OKF (local, gitignored) | `brain/` via `bun run brain:bootstrap` |
| Grafo de código (local) | `.graphify/out/` via Graphify |

**Remoto:** `https://github.com/jcafeitosa/GestiaPH` (privado).

## Início rápido (local)

```bash
cp .env.example .env
# Ajuste POSTGRES_PASSWORD no .env

bun install          # Graphify: exige Python ≥ 3.10 (macOS: `brew install python@3.12`)
bun run brain:bootstrap   # opcional: cópia inicial de brain/ para OpenKnowledge

docker compose up -d --build
curl -s http://127.0.0.1:3000/health
open http://127.0.0.1:8080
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