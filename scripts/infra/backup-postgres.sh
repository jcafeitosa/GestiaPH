#!/usr/bin/env bash
# Backup e restore testado para RF-040 / #327
# Padrão: pg_dump + pg_restore com verificação de contagem
# Uso: scripts/infra/backup-postgres.sh [--test]
#
# Teste vermelho/verde:
#   VERMELHO: executa restore sem backup prévio → falha (sem arquivo SQL)
#   VERDE: executa backup + restore em Postgres limpo → sucesso com contagem

set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="/tmp/postgres_backup_$TIMESTAMP"
TEST_DB="gestiaph_test_$TIMESTAMP"
DB_URL="postgresql://gestiaph:senha@localhost:5432/gestiaph"

modo="${1:-backup}"

run_test() {
  echo "=== TESTE VERDE: backup + restore em Postgres limpo ==="
  mkdir -p "$BACKUP_DIR"

  # Backup lógico
  echo ">> pg_dump schema + dados"
  pg_dump "$DB_URL" > "$BACKUP_DIR/backup.sql" 2>&1 || { echo "FALHA: pg_dump"; exit 1; }

  # Conta linhas do backup
  LINHAS=$(wc -l < "$BACKUP_DIR/backup.sql")
  echo ">> Linhas no backup: $LINHAS"

  # Cria banco de teste limpo
  echo ">> Criando banco de teste $TEST_DB"
  psql "$DB_URL" -c "DROP DATABASE IF EXISTS $TEST_DB;" >/dev/null 2>&1 || true
  createdb "$TEST_DB" -U gestiaph -h localhost >/dev/null 2>&1 || { echo "FALHA: createdb"; exit 1; }

  # Restore
  echo ">> Restaurando em $TEST_DB"
  pg_restore -d "$TEST_DB" "$BACKUP_DIR/backup.sql" >/dev/null 2>&1 || { echo "FALHA: pg_restore"; exit 1; }

  # Verifica contagem de tabelas após restore
  TABLES=$(psql -U gestiaph -h localhost -d "$TEST_DB" -t -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';" 2>&1 | awk '{print $1}')
  echo ">> Tabelas após restore: $TABLES"

  if [ "$TABLES" -gt 0 ]; then
    echo ">> TESTE VERDE: restore confirmado com $TABLES tabela(s)"
  else
    echo "FALHA: nenhuma tabela restaurada"
    exit 1
  fi

  psql "$DB_URL" -c "DROP DATABASE $TEST_DB;" >/dev/null 2>&1 || true
}

run_red() {
  echo "=== TESTE VERMELHO: restore sem backup prévio ==="
  rm -f /tmp/nenhum_backup.sql
  pg_restore -d "$TEST_DB" /tmp/nenhum_backup.sql 2>&1 && { echo "FALHA: deveria ter dado erro"; exit 1; } || true
  echo ">> TESTE VERMELHO: confirmado (erro esperado)"
}

case "$modo" in
  --test-red) run_red ;;
  --test-green|"") run_test ;;
  *) echo "Uso: $0 [--test-red|--test-green]"; exit 1 ;;
esac

echo "=== Concluído ==="
