# MyCondo

Plataforma **SaaS multi-tenant** para **copropiedades inteligentes** — **mercado inicial: Colombia** (propiedad horizontal, portería, PQRS, IoT/MQTT). Marca comercial neutra a definir; repositório em codinome *MyCondo*.

- Produto e copy ao usuário: **español (Colombia)** — ver [docs/product/mercado-inicial-colombia.md](docs/product/mercado-inicial-colombia.md).

## Repositório

| Área | Caminho |
| --- | --- |
| API (Bun) | `apps/api/` |
| Web (nginx estático → evoluir para SPA) | `apps/web/` |
| Compose local | `compose.yaml` |
| Documentação versionada | `docs/` |
| Conhecimento OKF (local, gitignored) | `brain/` via `npm run brain:bootstrap` |
| Grafo de código (local) | `.graphify/out/` via Graphify |

**Remoto:** `https://github.com/jcafeitosa/MyCondo` (privado).

## Início rápido (local)

```bash
cp .env.example .env
# Ajuste POSTGRES_PASSWORD no .env

npm install          # Graphify: exige Python ≥ 3.10 (macOS: `brew install python@3.12`)
npm run brain:bootstrap   # opcional: cópia inicial de brain/ para OpenKnowledge

docker compose up -d --build
curl -s http://127.0.0.1:3000/health
open http://127.0.0.1:8080
```

## Versionamento e releases

- **SemVer** no `package.json` raiz; **Release Please** abre PR de release e tag `v*`.
- **CHANGELOG.md** mantido pelo bot de release.
- Detalhes: [docs/ops/versioning-and-updates.md](docs/ops/versioning-and-updates.md).

## Updates automáticos

- **Renovate** (PRs agendados para npm, Docker, GitHub Actions) — ativar o app [Mend Renovate](https://github.com/apps/renovate) no repositório.
- **CI** em todo push/PR para `main`.
- **Imagens** publicadas no GHCR em tags `v*`.

## Agentes e documentação

- [AGENTS.md](AGENTS.md) — gate obrigatório (OpenKnowledge + Graphify + **stacks latest**).
- [docs/engineering/stack-catalog.md](docs/engineering/stack-catalog.md) — catálogo e links para docs oficiais.
- [docs/index.md](docs/index.md) — índice da documentação.
- [docs/sop/openknowledge-graphify.md](docs/sop/openknowledge-graphify.md) — protocolo OK + Graphify.

## Licença

MIT — ver [LICENSE](LICENSE).