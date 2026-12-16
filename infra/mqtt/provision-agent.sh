#!/usr/bin/env bash
# Cria credencial MQTT para um device ou agente, com acesso só a gestiaph/<coproperty_id>/access/ (ADR-004, M12 RN-1/RN-2).
# Uso: infra/mqtt/provision-agent.sh <agent_name> <coproperty_id> <device|agent> [door_id ...]
#
# Papel obrigatório, sem default e sem legacy (#257, decisão do CTO): cada chamador informa device ou agent.
#   device  edge device (lector/Frigate); o agent_name é o device_id. Lê access/command/<door_id> só para as portas
#           passadas no provisionamento (ao menos uma; sem wildcard). Publica somente access/event/<device_id> e
#           access/health/<device_id>, tópicos exatos. Não publica em command/ e não lê event/ nem health/.
#   agent   agente de serviço / API. Publica access/command/# dentro do prefixo do tenant; lê access/event/# e
#           access/health/#. Não recebe door_id. Não publica em event/ nem health/.
#
# Todas as roles: sem wildcard fora do prefixo, sem anônimo (mosquitto.conf: allow_anonymous false, password_file).
# A senha é gerada aleatoriamente e impressa uma única vez no stdout; não é gravada em texto claro.
# Segredos ficam em infra/mqtt/secrets/ (ignorado pelo git).
set -euo pipefail

if [[ $# -lt 3 ]]; then
  echo "uso: $0 <agent_name> <coproperty_id> <device|agent> [door_id ...]" >&2
  exit 2
fi

agent="$1"
coproperty="$2"
role="$3"
shift 3

if [[ ! "$agent" =~ ^[A-Za-z0-9._-]{1,64}$ ]]; then
  echo "agent_name inválido (use [A-Za-z0-9._-], até 64 caracteres)" >&2
  exit 2
fi
if [[ ! "$coproperty" =~ ^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$ ]]; then
  echo "coproperty_id deve ser UUID" >&2
  exit 2
fi
case "$role" in
  device|agent) ;;
  *)
    echo "role inválida: $role (use device ou agent)" >&2
    exit 2
    ;;
esac
if [[ "$role" == "device" && $# -eq 0 ]]; then
  echo "device exige ao menos um door_id" >&2
  exit 2
fi
if [[ "$role" == "agent" && $# -gt 0 ]]; then
  echo "agent não recebe door_id" >&2
  exit 2
fi
for door in "$@"; do
  if [[ ! "$door" =~ ^[A-Za-z0-9._-]{1,64}$ ]]; then
    echo "door_id inválido (use [A-Za-z0-9._-], até 64 caracteres; sem wildcard)" >&2
    exit 2
  fi
done

# Linhas de ACL por papel. Cada linha é uma grant dentro do prefixo do tenant; nada fora dele.
prefix="gestiaph/$coproperty"
case "$role" in
  device)
    acl_lines=()
    for door in "$@"; do
      acl_lines+=("topic read $prefix/access/command/$door")
    done
    acl_lines+=(
      "topic write $prefix/access/event/$agent"
      "topic write $prefix/access/health/$agent"
    )
    ;;
  agent)
    acl_lines=(
      "topic write $prefix/access/command/#"
      "topic read $prefix/access/event/#"
      "topic read $prefix/access/health/#"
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
image="public.ecr.aws/docker/library/eclipse-mosquitto@sha256:fa12172a051310efe5bcb7a6a11b77bd5faacb82cbacd7742aa758bf024fd8e4"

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
# O container de provisionamento roda como root, então o arquivo nasce com dono root. O broker roda como
# mosquitto (uid 1883) e precisa ler o arquivo: no Linux (CI) um root:600 vira EACCES e o broker não sobe.
# Por isso o dono passa para mosquitto e o modo continua 600 (ninguém fora do broker lê o hash).
docker run --rm -v "$secrets:/work" --entrypoint sh "$image" -c \
  'touch /work/passwd && mosquitto_passwd /work/passwd "$1" < /work/.new-password.tmp && chown mosquitto:mosquitto /work/passwd && chmod 600 /work/passwd' \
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
