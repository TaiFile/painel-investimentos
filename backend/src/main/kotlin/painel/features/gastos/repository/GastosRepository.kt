package painel.features.gastos.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository
import painel.infrastructure.dia
import java.time.LocalDate

data class LinhaConta(
    val id: String, val instituicao: String, val nome: String, val cartao: Boolean, val guarda: Boolean, val usado: Long? = null, val limite: Long? = null, val vencimento: LocalDate? = null,
)
data class LinhaDoBanco(val id: String, val conta: String, val data: LocalDate, val descricao: String, val centavos: Long, val categoria: String, val parcelas: Int = 1)

@Repository
class GastosRepository(private val db: JdbcClient) {
    fun contas(): List<LinhaConta> = db.sql("SELECT * FROM contas_do_banco WHERE ativa ORDER BY instituicao, nome").query { r, _ ->
        LinhaConta(r.getString("id"), r.getString("instituicao"), r.getString("nome"), r.getBoolean("cartao"), r.getBoolean("guarda"),
            r.getObject("usado") as Long?, r.getObject("limite") as Long?, r.getObject("vencimento", LocalDate::class.java))
    }.list()

    fun lancamentos(desde: LocalDate): List<LinhaDoBanco> =
        db.sql("SELECT l.* FROM lancamentos_do_banco l JOIN contas_do_banco c ON c.id = l.conta WHERE c.ativa AND l.data >= ? ORDER BY l.data, l.id").param(desde).query { r, _ ->
            LinhaDoBanco(r.getString("id"), r.getString("conta"), r.dia("data"), r.getString("descricao"), r.getLong("centavos"), r.getString("categoria"), r.getInt("parcelas"))
        }.list()

    fun descricaoDe(id: String): String? = db.sql("SELECT descricao FROM lancamentos_do_banco WHERE id = ?").param(id).query(String::class.java).optional().orElse(null)
    fun escolhidas(): Map<String, String> = pares("SELECT lugar, categoria FROM categorias_escolhidas") { it.getString(2) }
    fun limites(): Map<String, Long> = pares("SELECT categoria, centavos FROM limites_de_gasto") { it.getLong(2) }
    private fun <V : Any> pares(sql: String, valor: (java.sql.ResultSet) -> V) = db.sql(sql).query { r, _ -> r.getString(1) to valor(r) }.list().toMap()

    fun desativarContas() { db.sql("UPDATE contas_do_banco SET ativa = false").update() }

    fun salvar(c: LinhaConta) {
        db.sql("""INSERT INTO contas_do_banco (id, instituicao, nome, cartao, guarda, usado, limite, vencimento) VALUES (?, ?, ?, ?, ?, ?::bigint, ?::bigint, ?::date)
                  ON CONFLICT (id) DO UPDATE SET instituicao = EXCLUDED.instituicao, nome = EXCLUDED.nome, guarda = EXCLUDED.guarda, usado = EXCLUDED.usado,
                    limite = EXCLUDED.limite, vencimento = EXCLUDED.vencimento, ativa = true""")
            .params(listOf(c.id, c.instituicao, c.nome, c.cartao, c.guarda, c.usado, c.limite, c.vencimento)).update()
    }

    /** Troca tudo a partir de [desde]: uma compra pendente pode sumir ou voltar com outro código. O que é mais antigo continua. */
    fun trocar(conta: String, desde: LocalDate, linhas: List<LinhaDoBanco>) {
        db.sql("DELETE FROM lancamentos_do_banco WHERE conta = ? AND data >= ?").params(conta, desde).update()
        for (l in linhas) db.sql("INSERT INTO lancamentos_do_banco (id, conta, data, descricao, centavos, categoria, parcelas) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING")
            .params(l.id, conta, l.data, l.descricao, l.centavos, l.categoria, l.parcelas).update()
    }

    fun escolher(lugar: String, categoria: String) {
        db.sql("INSERT INTO categorias_escolhidas (lugar, categoria) VALUES (?, ?) ON CONFLICT (lugar) DO UPDATE SET categoria = EXCLUDED.categoria").params(lugar, categoria).update()
    }

    fun limitar(categoria: String, centavos: Long?) {
        if (centavos == null) db.sql("DELETE FROM limites_de_gasto WHERE categoria = ?").param(categoria).update()
        else db.sql("INSERT INTO limites_de_gasto (categoria, centavos) VALUES (?, ?) ON CONFLICT (categoria) DO UPDATE SET centavos = EXCLUDED.centavos").params(categoria, centavos).update()
    }
}
