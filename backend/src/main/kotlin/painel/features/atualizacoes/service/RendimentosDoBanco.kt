package painel.features.atualizacoes.service

import org.springframework.stereotype.Service
import painel.common.paraCentavos
import painel.features.atualizacoes.dto.RendimentoNoExtrato
import painel.features.atualizacoes.repository.ProventosDoBancoRepository
import painel.features.proventos.dto.TipoProvento
import painel.infrastructure.DadosDoBanco
import painel.infrastructure.Escrita
import tools.jackson.databind.JsonNode
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

@Service
class RendimentosDoBanco(private val repositorio: ProventosDoBancoRepository, private val escrita: Escrita) {
    /** Repetir não duplica, nem o que já veio da B3 ou foi lançado à mão. Devolve quantos entraram. */
    fun gravar(dados: DadosDoBanco): Int = escrita.umaPorVez {
        dados.contas.flatMap { it.lancamentos }.mapNotNull(::lerRendimento)
            .filter { !repositorio.jaTratado(it.transacao) && repositorio.ativoExiste(it.ticker) }.count { r ->
                val igual = repositorio.lancadoAntes(r)
                repositorio.anotar(r.transacao, igual ?: repositorio.inserir(r))
                igual == null
            }
    }
}

// A XP escreve "RENDIMENTOS DE CLIENTES ABCD11 S/              3".
private val DESCRICAO = Regex("""(.+?)\s+DE\s+CLIENTES\s+([A-Z][A-Z0-9]{3}\d{1,2})\s+S/.*""")

/** null quando o lançamento não é um rendimento que já caiu na conta. */
fun lerRendimento(l: JsonNode): RendimentoNoExtrato? {
    val (oQue, ticker) = DESCRICAO.matchEntire(l.path("description").asString("").trim().uppercase())?.destructured ?: return null
    val tipo = when {
        oQue.startsWith("RENDIMENTO") -> TipoProvento.RENDIMENTO
        oQue.startsWith("DIVIDENDO") -> TipoProvento.DIVIDENDO
        oQue.startsWith("JUROS") || oQue.startsWith("JCP") -> TipoProvento.JCP
        else -> return null
    }
    val valor = l.path("amount").asDouble(0.0)
    if (l.path("type").asString("") != "CREDIT" || l.path("status").asString("") == "PENDING" || l.path("currencyCode").asString("") != "BRL" || valor <= 0) return null
    val transacao = l.path("id").asString("").ifEmpty { return null }
    return RendimentoNoExtrato(transacao, diaDoLancamento(l), ticker, tipo, paraCentavos(valor))
}

/** A data vem em UTC. Só com o dia, já é a data certa; com hora, vale a de São Paulo. */
fun diaDoLancamento(l: JsonNode): LocalDate {
    val texto = l.path("date").asString()
    return if (texto.length == 10 || "T00:00:00" in texto) LocalDate.parse(texto.take(10)) else Instant.parse(texto).atZone(ZoneId.of("America/Sao_Paulo")).toLocalDate()
}
