-- Contas e cartões lidos do banco, para acompanhar entradas e gastos.
CREATE TABLE contas_do_banco (
  id          TEXT PRIMARY KEY,
  instituicao TEXT NOT NULL,
  nome        TEXT NOT NULL,
  cartao      BOOLEAN NOT NULL,
  -- Corretora: o que chega nela é dinheiro guardado, não ganho nem gasto.
  guarda      BOOLEAN NOT NULL,
  usado       BIGINT,
  limite      BIGINT,
  vencimento  DATE,
  ativa       BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE lancamentos_do_banco (
  id        TEXT PRIMARY KEY,
  conta     TEXT NOT NULL REFERENCES contas_do_banco (id) ON DELETE CASCADE,
  data      DATE NOT NULL,
  descricao TEXT NOT NULL,
  -- Positivo quando o dinheiro entra na conta, negativo quando sai.
  centavos  BIGINT NOT NULL,
  -- O código da categoria na Pluggy.
  categoria TEXT NOT NULL,
  parcelas  INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX lancamentos_do_banco_por_conta ON lancamentos_do_banco (conta, data);

-- A categoria que a pessoa escolheu para um lugar vale para tudo o que vier dele.
CREATE TABLE categorias_escolhidas (
  lugar     TEXT PRIMARY KEY,
  categoria TEXT NOT NULL CHECK (categoria IN ('Mercado', 'Restaurantes', 'Delivery', 'Transporte', 'Casa e contas', 'Compras', 'Assinaturas e apps',
    'Saúde e bem-estar', 'Lazer', 'Viagem', 'Educação', 'Pix para pessoas', 'Serviços', 'Taxas e empréstimos', 'Outros'))
);

CREATE TABLE limites_de_gasto (
  categoria TEXT PRIMARY KEY CHECK (categoria IN ('Mercado', 'Restaurantes', 'Delivery', 'Transporte', 'Casa e contas', 'Compras', 'Assinaturas e apps',
    'Saúde e bem-estar', 'Lazer', 'Viagem', 'Educação', 'Pix para pessoas', 'Serviços', 'Taxas e empréstimos', 'Outros')),
  centavos  BIGINT NOT NULL CHECK (centavos > 0)
);
