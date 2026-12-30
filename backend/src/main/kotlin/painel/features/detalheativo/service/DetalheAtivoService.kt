package painel.features.detalheativo.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.features.detalheativo.dto.DetalheAtivo
import painel.features.detalheativo.repository.DetalheAtivoRepository
import painel.features.operacoes.repository.OperacoesRepository
import painel.features.proventos.repository.ProventosRepository

@Service
class DetalheAtivoService(
    private val repositorio: DetalheAtivoRepository,
    private val operacoes: OperacoesRepository,
    private val proventos: ProventosRepository,
) {
    /** Histórico de um ativo, mesmo que ele já tenha saído da carteira. */
    fun ver(codigo: String): DetalheAtivo {
        val ticker = codigo.trim().uppercase()
        val ativo = repositorio.ativo(ticker) ?: throw ErroDePedido("$ticker não está no painel.")
        return DetalheAtivo(ticker, ativo.nome, ativo.classe, repositorio.precos(ticker), operacoes.listar(ticker), proventos.listar(ticker))
    }
}
