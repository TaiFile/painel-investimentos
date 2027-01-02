package painel.features.detalheativo.dto

import painel.common.Classe
import painel.features.operacoes.dto.Operacao
import painel.features.proventos.dto.Provento
import java.time.LocalDate

data class PrecoNoDia(val data: LocalDate, val preco: Double)
data class DetalheAtivo(
    val ticker: String, val nome: String, val classe: Classe,
    val precos: List<PrecoNoDia>, val operacoes: List<Operacao>, val proventos: List<Provento>,
)
