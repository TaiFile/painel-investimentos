-- Última resposta de cada fonte da internet (índices e notícias). Pode ser apagada: o painel busca de novo.
CREATE TABLE cache_externo (
  chave         TEXT PRIMARY KEY,
  dados         JSONB NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
