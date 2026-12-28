-- Guarda qual seed já entrou, para ela não voltar depois que você apagar algo.
CREATE TABLE seeds_aplicadas (
  arquivo TEXT PRIMARY KEY,
  em      TIMESTAMPTZ NOT NULL DEFAULT now()
);
