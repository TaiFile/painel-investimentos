-- Dinheiro fica em centavos inteiros, para não acumular erro de arredondamento.
CREATE TABLE ativos (
  ticker TEXT PRIMARY KEY,
  nome   TEXT NOT NULL,
  classe TEXT NOT NULL CHECK (classe IN ('Ação', 'ETF', 'Fundo imobiliário'))
);

CREATE TABLE operacoes (
  id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data       DATE NOT NULL,
  ticker     TEXT NOT NULL REFERENCES ativos (ticker),
  tipo       TEXT NOT NULL CHECK (tipo IN ('compra', 'venda')),
  quantidade NUMERIC(20, 8) NOT NULL CHECK (quantidade > 0),
  centavos   BIGINT NOT NULL CHECK (centavos >= 0),
  chave_b3   TEXT UNIQUE
);
CREATE INDEX operacoes_data ON operacoes (data);

CREATE TABLE proventos (
  id       INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  data     DATE NOT NULL,
  ticker   TEXT NOT NULL REFERENCES ativos (ticker),
  tipo     TEXT NOT NULL,
  centavos BIGINT NOT NULL CHECK (centavos > 0),
  chave_b3 TEXT UNIQUE
);

CREATE TABLE fechamentos (
  data         DATE PRIMARY KEY,
  ibovespa_pct DOUBLE PRECISION,
  resumo       JSONB
);

CREATE TABLE cotacoes (
  data              DATE NOT NULL REFERENCES fechamentos (data) ON DELETE CASCADE,
  ticker            TEXT NOT NULL REFERENCES ativos (ticker),
  centavos          BIGINT NOT NULL CHECK (centavos > 0),
  centavos_anterior BIGINT CHECK (centavos_anterior > 0),
  PRIMARY KEY (data, ticker)
);

-- Guarda qual seed já entrou, para ela não voltar depois que você apagar algo.
CREATE TABLE seeds_aplicadas (
  arquivo TEXT PRIMARY KEY,
  em      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Última resposta de cada fonte da internet (índices e notícias). Pode ser apagada: o painel busca de novo.
CREATE TABLE cache_externo (
  chave         TEXT PRIMARY KEY,
  dados         JSONB NOT NULL,
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
