-- Com as compras e vendas de cada título, dá para saber quanto havia dele em cada dia.
ALTER TABLE renda_fixa_lancamentos ADD COLUMN quantidade NUMERIC(20, 8);
-- Desde quando essas compras e vendas são conhecidas. Vazio quando o banco não informa.
ALTER TABLE renda_fixa ADD COLUMN historico_desde DATE;

ALTER TABLE atualizacoes_automaticas DROP CONSTRAINT atualizacoes_automaticas_tarefa_check;
ALTER TABLE atualizacoes_automaticas ADD CHECK (tarefa IN ('precos', 'rendimentos', 'tesouro'));
