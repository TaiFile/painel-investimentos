CREATE TABLE metas (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nome          TEXT NOT NULL,
  centavos_alvo BIGINT NOT NULL CHECK (centavos_alvo > 0),
  prazo         DATE,
  criada_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
