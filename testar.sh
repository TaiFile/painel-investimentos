#!/usr/bin/env bash
# Roda os testes no Docker. Não precisa de Java nem de Node instalados.
set -euo pipefail
cd "$(dirname "$0")"

testes() { docker compose -f docker-compose.testes.yml "$@"; }
limpar() { testes down -v --remove-orphans >/dev/null 2>&1 || true; }

unit() {
  testes build testes-backend testes-frontend
  testes run --rm --no-deps testes-backend mvn -o -B -ntp test -DexcludedGroups=integracao
  testes run --rm --no-deps testes-frontend npm run test:unit
}
integracao() {
  testes build testes-backend testes-frontend
  testes up -d --wait banco
  testes run --rm testes-backend mvn -o -B -ntp test -Dgroups=integracao
  testes run --rm --no-deps testes-frontend npm run test:integration
}
e2e() {
  testes build backend frontend smoke e2e
  mkdir -p e2e/resultado
  testes up -d --wait banco backend frontend
  testes run --rm smoke # se nem subiu, não vale a pena rodar o resto
  testes run --rm e2e
}
# Este olha o seu painel de verdade, já no ar. Só lê.
# O --no-deps é essencial: sem ele, o Docker religa o que caiu e esconde a falha.
smoke() {
  if [ -z "$(docker compose ps -q --status running frontend)" ]; then
    echo "O painel está desligado. Ligue com: ./painel.command"
    return 1
  fi
  docker compose --progress quiet --profile smoke build smoke
  docker compose --progress quiet --profile smoke run --rm --no-deps smoke
}

case "${1:-}" in
  unit) trap limpar EXIT; unit ;;
  integracao) trap limpar EXIT; integracao ;;
  e2e) trap limpar EXIT; e2e ;;
  tudo) trap limpar EXIT; unit; integracao; e2e ;;
  smoke) smoke ;;
  *)
    echo "Uso: ./testar.sh unit | integracao | e2e | tudo | smoke"
    echo "  smoke confere o seu painel no ar, sem mexer nele. Os outros usam um banco à parte."
    exit 1 ;;
esac
