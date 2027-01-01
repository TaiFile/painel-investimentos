package painel.features.corretora.dto

import painel.common.Classe
import painel.features.operacoes.dto.TipoOperacao
import java.time.LocalDate

/** Uma compra ou venda como a corretora informa, com a data do negócio. A B3 usa a da liquidação, dias depois. */
data class Negocio(val transacao: String, val ticker: String, val tipo: TipoOperacao, val data: LocalDate, val quantidade: Double, val centavos: Long)
/** [em]: a que dia se refere. */
data class PosicaoNaCorretora(val ticker: String, val nome: String, val classe: Classe, val quantidade: Double, val em: LocalDate)

/** A corretora e o painel não concordam sobre quanto a pessoa tem. */
data class Diferenca(val ticker: String, val noPainel: Double, val naCorretora: Double, val em: LocalDate)
