-- Quanto do CDI cada cofrinho rende, a partir de quando. O banco não informa, e as promoções têm data e limite.
-- Substitui renda_fixa.percentual_cdi, que só guardava uma taxa e deixa de ser lida.
CREATE TABLE taxas_dos_cofrinhos (
  aplicacao  TEXT NOT NULL REFERENCES renda_fixa (id) ON DELETE CASCADE,
  -- 2000-01-01: desde sempre.
  desde      DATE NOT NULL,
  percentual NUMERIC(6, 2) NOT NULL CHECK (percentual BETWEEN 0 AND 300),
  -- O que passar deste valor rende 100% do CDI. Vazio: sem limite.
  limite_centavos BIGINT CHECK (limite_centavos > 0),
  PRIMARY KEY (aplicacao, desde)
);
-- Só quem já corrigiu um cofrinho escolheu a taxa. Nos outros, os 100% eram suposição.
INSERT INTO taxas_dos_cofrinhos (aplicacao, desde, percentual)
SELECT id, DATE '2000-01-01', percentual_cdi FROM renda_fixa WHERE id IN (SELECT aplicacao FROM renda_fixa_conferidos);
