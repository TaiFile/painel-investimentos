-- Compras e vendas informadas pela corretora que o painel já tratou. Uma operação que a pessoa apagar não volta.
CREATE TABLE negocios_da_corretora (
  transacao TEXT PRIMARY KEY
);
-- 'veio': a operação foi criada a partir da corretora. 'confere': já existia, e a corretora informou a mesma.
ALTER TABLE operacoes ADD COLUMN corretora TEXT CHECK (corretora IN ('veio', 'confere'));

-- Quanto a corretora diz que a pessoa tem, para avisar quando não bate com o painel.
CREATE TABLE posicoes_na_corretora (
  ticker     TEXT PRIMARY KEY,
  quantidade NUMERIC(20, 8) NOT NULL,
  em         DATE NOT NULL
);
