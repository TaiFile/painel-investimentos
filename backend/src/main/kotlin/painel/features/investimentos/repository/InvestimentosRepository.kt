package painel.features.investimentos.repository

import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Repository

/** Quem lê a carteira e a renda fixa já tira os desligados na consulta. Aqui fica só a escolha. */
@Repository
class InvestimentosRepository(private val db: JdbcClient) {
    fun desligados(): Set<String> = db.sql("SELECT id FROM investimentos_desligados").query { r, _ -> r.getString(1) }.list().toSet()

    fun ligar(id: String) { db.sql("DELETE FROM investimentos_desligados WHERE id = ?").param(id).update() }
    fun desligar(id: String) { db.sql("INSERT INTO investimentos_desligados (id) VALUES (?) ON CONFLICT DO NOTHING").param(id).update() }
}
