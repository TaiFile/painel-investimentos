#!/usr/bin/env bash
# Liga o painel, confere se está tudo certo e abre a página.
# No Mac: dois cliques neste arquivo. No terminal: ./painel.command
set -uo pipefail
cd "$(dirname "$0")"
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.docker/bin"

parar() { printf '\n❌ %s\n\n' "$1"; exit 1; }

# Liga a trava que impede dados pessoais de entrarem no git.
[ -d .git ] && git config core.hooksPath .githooks 2>/dev/null

command -v docker >/dev/null || parar "Docker não encontrado. Veja como instalar na seção Rodar do README.md"

if ! docker info >/dev/null 2>&1; then
  if command -v colima >/dev/null; then
    colima start || parar "O Colima não ligou. O motivo está nas linhas acima."
  elif [ "$(uname)" = Darwin ]; then
    open -a Docker 2>/dev/null
  fi
  printf 'Esperando o Docker abrir'
  for _ in $(seq 60); do
    docker info >/dev/null 2>&1 && break
    printf '.'; sleep 2
  done
  echo
  docker info >/dev/null 2>&1 || parar "O Docker não ligou. Abra o Docker Desktop ou rode: colima start"
fi

if [ ! -f .env ]; then
  # Senha nova com volume antigo deixaria o banco trancado.
  docker volume inspect painel-investimentos_dados-do-banco >/dev/null 2>&1 &&
    parar "Falta o arquivo .env, mas já existe um banco com a senha antiga. Recupere o .env."
  sed "s/troque-esta-senha/$(LC_ALL=C tr -dc 'a-zA-Z0-9' < /dev/urandom | head -c 32)/" .env.example > .env
  chmod 600 .env
  echo "Criei o .env com uma senha nova para o banco."
fi
# O backend roda no Docker com outro usuário e precisa conseguir ler estas pastas.
chmod -R a+rX backend/seeds smoke 2>/dev/null

echo "Ligando o painel. Na primeira vez leva alguns minutos."
registro=$(mktemp)
if ! docker compose up -d --build --wait >"$registro" 2>&1; then
  tail -n 15 "$registro"
  docker compose logs --tail 15 backend 2>/dev/null
  parar "O painel não subiu. O motivo está nas linhas acima. Registro completo: $registro"
fi
rm -f "$registro"

./testar.sh smoke || exit 1

endereco="http://$(docker compose port frontend 80)"
endereco=${endereco/127.0.0.1/localhost}
echo "  $endereco"
[ "$(uname)" = Darwin ] && open "$endereco"
exit 0
