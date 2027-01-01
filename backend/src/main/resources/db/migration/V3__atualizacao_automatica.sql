-- Como foi a última tentativa de cada atualização automática.
CREATE TABLE atualizacoes_automaticas (
  tarefa       TEXT PRIMARY KEY CHECK (tarefa IN ('precos', 'rendimentos')),
  deu_certo_em TIMESTAMPTZ,
  erro         TEXT
);

-- Lançamentos do extrato do banco já tratados. Um provento que a pessoa apagar não volta na próxima leitura.
CREATE TABLE proventos_do_banco (
  transacao   TEXT PRIMARY KEY,
  provento_id INTEGER UNIQUE REFERENCES proventos (id) ON DELETE SET NULL
);
