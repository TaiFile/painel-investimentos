package painel.features.importacaob3.service

import org.springframework.stereotype.Service
import painel.common.ErroDePedido
import painel.common.paraCentavos
import painel.features.ativos.service.AtivosService
import painel.features.carteira.service.CarteiraService
import painel.features.importacaob3.dto.DeOperacao
import painel.features.importacaob3.dto.DeProvento
import painel.features.importacaob3.dto.Lancamento
import painel.features.importacaob3.dto.ResultadoImportacao
import painel.features.importacaob3.repository.ImportacaoB3Repository
import painel.features.operacoes.dto.TipoOperacao
import painel.features.proventos.dto.TipoProvento
import painel.infrastructure.Escrita
import java.time.LocalDate

private val COLUNAS = listOf("Entrada/Saída", "Data", "Movimentação", "Produto", "Quantidade", "Valor da Operação")
// Só papéis de bolsa: "PETR4 - NOME". Tesouro e CDB não têm esse formato.
private val PAPEL = Regex("""([A-Z][A-Z0-9]{3}\d{1,2}) - (.+)""")
private val DATA = Regex("""(\d{2})/(\d{2})/(\d{4})""")

@Service
class ImportacaoB3Service(
    private val repositorio: ImportacaoB3Repository,
    private val ativos: AtivosService,
    private val carteira: CarteiraService,
    private val escrita: Escrita,
) {
    /** Lê o extrato de Movimentação da B3. Importar de novo um período repetido não duplica. */
    fun importar(linhas: List<List<Any?>>): ResultadoImportacao {
        val cabecalho = linhas.firstOrNull().orEmpty().map { it.toString().trim() }
        val falta = COLUNAS - cabecalho.toSet()
        if (falta.isNotEmpty()) throw ErroDePedido("Este arquivo não parece ser o extrato de Movimentação da B3. Falta: ${falta.joinToString()}.")
        val (entradaSaida, data, movimentacao, produto, quantidade) = COLUNAS.map(cabecalho::indexOf)
        val valor = cabecalho.indexOf(COLUNAS.last())

        var novas = 0
        var jaExistiam = 0
        val ignoradas = mutableListOf<String>()
        val vistas = mutableMapOf<String, Int>()

        escrita.umaPorVez {
            for (l in linhas.drop(1)) {
                val lancamento = interpretar(
                    entrada = l.texto(entradaSaida) == "Credito", movimentacao = l.texto(movimentacao), produto = l.texto(produto),
                    data = l.texto(data), quantidade = l.numero(quantidade), valor = l.numero(valor),
                )
                if (lancamento == null) {
                    ignoradas += "${l.texto(data)}  ${l.texto(movimentacao)}  ${l.texto(produto)}"
                    continue
                }
                // Duas linhas idênticas no mesmo arquivo são duas operações: a chave leva a ordem.
                val chave = "${lancamento.base}|${vistas.merge(lancamento.base, 1, Int::plus)}"
                if (repositorio.jaImportado(lancamento, chave)) { jaExistiam++; continue }

                ativos.garantir(lancamento.ticker, lancamento.nome)
                // Lançado antes à mão ou pelo Claude? A B3 usa a data da liquidação, dias depois da compra.
                if (repositorio.marcarManual(lancamento, chave)) { jaExistiam++; continue }
                repositorio.inserir(lancamento, chave)
                novas++
            }
            carteira.conferirSaldos()
        }
        return ResultadoImportacao(novas, jaExistiam, ignoradas)
    }

    private fun List<Any?>.texto(i: Int) = getOrNull(i)?.toString()?.trim().orEmpty()
    private fun List<Any?>.numero(i: Int) = texto(i).toDoubleOrNull() ?: 0.0
}

/** null quando a linha não é compra, venda nem rendimento de um papel de bolsa. */
fun interpretar(entrada: Boolean, movimentacao: String, produto: String, data: String, quantidade: Double, valor: Double): Lancamento? {
    val (ticker, nomeLongo) = PAPEL.matchEntire(produto)?.destructured ?: return null
    val (dia, mes, ano) = DATA.matchEntire(data)?.destructured ?: return null
    if (valor <= 0) return null
    val quando = LocalDate.of(ano.toInt(), mes.toInt(), dia.toInt())
    val nome = nomeLongo.replace(Regex("\\s+"), " ")
    if (movimentacao == "Transferência - Liquidação") {
        if (quantidade <= 0) return null
        return DeOperacao(quando, ticker, nome, paraCentavos(valor), quantidade, if (entrada) TipoOperacao.COMPRA else TipoOperacao.VENDA)
    }
    val tipo = TipoProvento.entries.find { entrada && it.texto.equals(movimentacao, ignoreCase = true) } ?: return null
    return DeProvento(quando, ticker, nome, paraCentavos(valor), quantidade, tipo)
}
