#!/usr/bin/env bash
# Cria credencial MQTT para um agente/device com acesso só a gestiaph/<coproperty_id>/#.
# Uso: infra/mqtt/provision-agent.sh <agent_name> <coproperty_id>
# A senha é gerada aleatoriamente e impressa uma única vez no stdout; não é gravada em texto claro.
# Segredos ficam em infra/mqtt/secrets/ (ignorado pelo git).
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "uso: $0 <agent_name> <coproperty_id>" >&2
  exit 2
fi

agent="$1"
coproperty="$2"

if [[ ! "$agent" =~ ^[A-Za-z0-9._-]{1,64}$ ]]; then
  echo "agent_name inválido (use [A-Za-z0-9._-], até 64 caracteres)" >&2
  exit 2
fi
if [[ ! "$coproperty" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
  echo "coproperty_id deve ser UUID" >&2
  exit 2
fi

dir="$(cd "$(dirname "$0")" && pwd)"
secrets="$dir/secrets"
mkdir -p "$secrets"
chmod 700 "$secrets"

if [[ -f "$secrets/acl" ]] && grep -qx "user $agent" "$secrets/acl"; then
  echo "agente já existe: $agent" >&2
  exit 1
fi

password="$(openssl rand -base64 32 | tr -d '\n=/+' | cut -c1-40)"
image="eclipse-mosquitto:latest"

# mosquitto_passwd roda dentro da imagem oficial: o hash (PBKDF2) é o único valor gravado.
docker run --rm -v "$secrets:/work" --entrypoint sh "$image" -c \
  "touch /work/passwd && mosquitto_passwd -b /work/passwd '$agent' '$password' && chmod 644 /work/passwd"

if [[ ! -f "$secrets/acl" ]]; then
  echo "# ACL deny-by-default (ADR-004): só agentes provisionados abaixo." > "$secrets/acl"
fi
{
  echo ""
  echo "user $agent"
  echo "topic readwrite gestiaph/$coproperty/#"
} >> "$secrets/acl"
chmod 644 "$secrets/acl"

echo "agente: $agent"
echo "coproperty_id: $coproperty"
echo "senha (exibida uma vez): $password"
