package painel.features.atualizacoes.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.features.atualizacoes.dto.Atualizacao
import painel.features.atualizacoes.dto.Automatica
import painel.features.atualizacoes.dto.Tarefa

@Repository
class AtualizacoesRepository(private val db: JdbcClient) {
    fun marcar(ferramenta: String) {
        db.sql("INSERT INTO atualizacoes_do_claude (ferramenta) VALUES (?) ON CONFLICT (ferramenta) DO UPDATE SET em = now()").param(ferramenta).update()
    }

    fun deuCerto(t: Tarefa) {
        db.sql("INSERT INTO atualizacoes_automaticas (tarefa, deu_certo_em) VALUES (?, now()) ON CONFLICT (tarefa) DO UPDATE SET deu_certo_em = now(), erro = NULL")
            .param(t.texto).update()
    }

    fun falhou(t: Tarefa, erro: String) {
        db.sql("INSERT INTO atualizacoes_automaticas (tarefa, erro) VALUES (?, ?) ON CONFLICT (tarefa) DO UPDATE SET erro = EXCLUDED.erro").params(t.texto, erro).update()
    }

    fun ver(t: Tarefa): Automatica? = db.sql("SELECT deu_certo_em, erro FROM atualizacoes_automaticas WHERE tarefa = ?").param(t.texto)
        .query { r, _ -> Automatica(r.getTimestamp("deu_certo_em")?.toInstant(), r.getString("erro")) }.optional().orElse(null)

    fun ultima(): Atualizacao? = db.sql("SELECT ferramenta, em FROM atualizacoes_do_claude ORDER BY em DESC LIMIT 1")
        .query { r, _ -> Atualizacao(r.getString("ferramenta"), r.getTimestamp("em").toInstant()) }.optional().orElse(null)
}
