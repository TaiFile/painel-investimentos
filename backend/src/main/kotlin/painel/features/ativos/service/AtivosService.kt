package painel.features.ativos.service

import org.springframework.stereotype.Service
import painel.common.Classe
import painel.common.ErroDePedido
import painel.features.ativos.repository.AtivosRepository
import java.text.Normalizer

fun semAcento(s: String) = Normalizer.normalize(s, Normalizer.Form.NFD).replace(Regex("\\p{M}"), "")

fun classificar(nome: String): Classe {
    val n = semAcento(nome).uppercase()
    return when {
        Regex("""IMOBILIARIO|\bFII\b""").containsMatchIn(n) -> Classe.FUNDO_IMOBILIARIO
        // A B3 corta nomes longos, então "FUNDO DE INDICE" pode chegar como "FUNDO DE I".
        Regex("""\bETF\b|\bFUNDO\b|\bFDO\b""").containsMatchIn(n) -> Classe.ETF
        else -> Classe.ACAO
    }
}

@Service
class AtivosService(private val repositorio: AtivosRepository) {
    fun garantir(ticker: String, nome: String? = null, classe: Classe? = null) {
        if (repositorio.existe(ticker)) return
        if (nome == null) throw ErroDePedido("$ticker ainda não está cadastrado. Informe também o nome do ativo.")
        repositorio.inserir(ticker, nome, classe ?: classificar(nome))
    }

    fun nenhumCadastrado() = repositorio.nenhumCadastrado()

    /** Só os que a pessoa ainda tem. */
    fun emCarteira(comDesligados: Boolean = false) = repositorio.emCarteira(comDesligados)
}
