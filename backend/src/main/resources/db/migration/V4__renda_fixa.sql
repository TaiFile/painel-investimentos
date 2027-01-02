-- O que rende sozinho: títulos, contas e cofrinhos lidos do banco.
CREATE TABLE renda_fixa (
  id             TEXT PRIMARY KEY,
  tipo           TEXT NOT NULL CHECK (tipo IN ('titulo', 'conta', 'cofrinho')),
  instituicao    TEXT NOT NULL,
  nome           TEXT NOT NULL,
  taxa           TEXT,
  vencimento     DATE,
  percentual_cdi NUMERIC(6, 2) NOT NULL DEFAULT 100 CHECK (percentual_cdi BETWEEN 0 AND 300),
  ativa          BOOLEAN NOT NULL DEFAULT true
);

-- O valor em cada dia lido. O do cofrinho não vem do banco: é calculado.
CREATE TABLE renda_fixa_valores (
  aplicacao  TEXT NOT NULL REFERENCES renda_fixa (id) ON DELETE CASCADE,
  data       DATE NOT NULL,
  centavos   BIGINT NOT NULL,
  quantidade NUMERIC(20, 8),
  PRIMARY KEY (aplicacao, data)
);

CREATE TABLE renda_fixa_lancamentos (
  transacao TEXT PRIMARY KEY,
  aplicacao TEXT NOT NULL REFERENCES renda_fixa (id) ON DELETE CASCADE,
  data      DATE NOT NULL,
  tipo      TEXT NOT NULL CHECK (tipo IN ('deposito', 'retirada', 'rendimento')),
  centavos  BIGINT NOT NULL CHECK (centavos >= 0)
);

-- O valor do cofrinho que a pessoa conferiu no app do banco. A conta recomeça dele.
CREATE TABLE renda_fixa_conferidos (
  aplicacao TEXT PRIMARY KEY REFERENCES renda_fixa (id) ON DELETE CASCADE,
  data      DATE NOT NULL,
  centavos  BIGINT NOT NULL CHECK (centavos >= 0)
);
