#!/usr/bin/env bash
# Cria credencial MQTT para um agente/device com acesso só a gestiaph/<coproperty_id>/ (ADR-004, M12 RN-1).
# Uso: infra/mqtt/provision-agent.sh <agent_name> <coproperty_id> [role]
#
# role (opcional, default "legacy"):
#   legacy  readwrite em gestiaph/<coproperty_id>/#. Comportamento anterior, mantido para os chamadores atuais
#           (job CI mqtt-tenant e runbook). Continua restrito ao prefixo do tenant, mas é mais amplo que os papéis
#           (#257) sem readwrite amplo: mesmo escopo por device do papel device, usando 
#   device  edge device (lector/Frigate). Assina somente command/ do proprio agent_name (id do device);
#           publica somente events/ e health/ do proprio agent_name. Nunca readwrite amplo no prefixo.
#           Não publica em command/ e não lê event/ nem health/.
#   agent   agente de serviço / API. Publica command/#; lê event/# e health/# do próprio tenant.
#           Não publica em event/ nem health/.
#
# Todas as roles: sem wildcard fora do prefixo, sem anônimo (mosquitto.conf: allow_anonymous false, password_file).
# A senha é gerada aleatoriamente e impressa uma única vez no stdout; não é gravada em texto claro.
# Segredos ficam em infra/mqtt/secrets/ (ignorado pelo git).
set -euo pipefail

if [[ $# -lt 2 || $# -gt 3 ]]; then
  echo "uso: $0 <agent_name> <coproperty_id> [legacy|device|agent]" >&2
  exit 2
fi

agent="$1"
coproperty="$2"
role="${3-legacy}"  # unset -> legacy; an empty argument stays empty and is refused below

if [[ ! "$agent" =~ ^[A-Za-z0-9._-]{1,64}$ ]]; then
  echo "agent_name inválido (use [A-Za-z0-9._-], até 64 caracteres)" >&2
  exit 2
fi
if [[ ! "$coproperty" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
  echo "coproperty_id deve ser UUID" >&2
  exit 2
fi
case "$role" in
  legacy|device|agent) ;;
  *)
    echo "role inválida: $role (use legacy, device ou agent)" >&2
    exit 2
    ;;
esac

# Linhas de ACL por papel. Cada linha é uma grant dentro do prefixo do tenant; nada fora dele.
prefix="gestiaph/$coproperty"
case "$role" in
  legacy)
    acl_lines=(
      "topic read $prefix/command/$agent/#"
      "topic write $prefix/events/$agent/#"
      "topic write $prefix/health/$agent/#"
    )
    ;;
  device)
    acl_lines=(
      "topic read $prefix/command/$agent/#"
      "topic write $prefix/events/$agent/#"
      "topic write $prefix/health/$agent/#"
    )
    ;;
  agent)
    acl_lines=(
      "topic write $prefix/command/#"
      "topic read $prefix/event/#"
      "topic read $prefix/events/#"
      "topic read $prefix/health/#"
    )
    ;;
esac

dir="$(cd "$(dirname "$0")" && pwd)"
secrets="$dir/secrets"
mkdir -p "$secrets"
chmod 700 "$secrets"

if [[ -f "$secrets/acl" ]] && grep -qx "user $agent" "$secrets/acl"; then
  echo "agente já existe: $agent" >&2
  exit 1
fi

password="$(openssl rand -base64 32 | tr -d '\n=/+' | cut -c1-40)"
image="eclipse-mosquitto:2"

# RF-176: a senha nunca vai no argv do docker (visível em ps para qualquer usuário local). Ela trafega por
# um arquivo temporário dentro de secrets/ (diretório 700, arquivo 600, removido na saída) e entra no
# container pelo stdin do mosquitto_passwd interativo, que lê as duas linhas (senha + confirmação) do stdin.
# A imagem pinada não traz openssl nem a flag -i do mosquitto_passwd antigo, então o modo interativo é o
# caminho sem senha no argv.
tmp_pw="$secrets/.new-password.tmp"
rm -f "$tmp_pw"
# umask 077 so the file is born 600 (600 only after chmod would leave a world-readable window if a
# stale file survived; secrets/ is 700, but the password file itself must never depend on that alone).
(umask 077; printf '%s\n%s\n' "$password" "$password" > "$tmp_pw")
chmod 600 "$tmp_pw"
trap 'rm -f "$tmp_pw"' EXIT

# mosquitto_passwd roda dentro da imagem oficial: o hash (PBKDF2) é o único valor gravado.
docker run --rm -v "$secrets:/work" --entrypoint sh "$image" -c \
  'touch /work/passwd && mosquitto_passwd /work/passwd "$1" < /work/.new-password.tmp && chmod 644 /work/passwd' \
  sh "$agent"

if [[ ! -f "$secrets/acl" ]]; then
  echo "# ACL deny-by-default (ADR-004): só agentes provisionados abaixo." > "$secrets/acl"
fi
{
  echo ""
  echo "user $agent"
  for line in "${acl_lines[@]}"; do
    echo "$line"
  done
} >> "$secrets/acl"
chmod 644 "$secrets/acl"

echo "agente: $agent"
echo "coproperty_id: $coproperty"
echo "role: $role"
echo "senha (exibida uma vez): $password"
