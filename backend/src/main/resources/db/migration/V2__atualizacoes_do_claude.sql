-- Última vez que o Claude gravou algo no painel, por ferramenta do MCP.
CREATE TABLE atualizacoes_do_claude (
  ferramenta TEXT PRIMARY KEY,
  em         TIMESTAMPTZ NOT NULL DEFAULT now()
);
