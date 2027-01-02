package painel.features.rendafixa.service

import org.springframework.stereotype.Service
import painel.features.indices.dto.Ponto
import painel.features.rendafixa.repository.LinhaAplicacao
import painel.infrastructure.Fontes
import java.time.Clock
import java.time.Duration
import java.time.LocalDate
import java.time.format.DateTimeFormatter

/** O preço de cada título em cada dia, publicado pelo Tesouro Nacional no dia útil seguinte. */
@Service
class TesouroDireto(private val fontes: Fontes, private val relogio: Clock) {
    /** Um arquivo só, com todos os títulos desde 2004. Guarda apenas os da pessoa, de um ano para cá. null se a fonte nunca respondeu. */
    fun precos(titulos: Collection<LinhaAplicacao>): Precos? {
        val nomes = titulos.mapNotNull(::noTesouro).distinct().sorted()
        if (nomes.isEmpty()) return Precos(emptyMap(), antigo = false)
        // São uns 13 MB: não vale a pena baixar a toda hora.
        return fontes.comCache<Map<String, List<Ponto>>>("tesouro:${nomes.joinToString(";")}", VALIDADE) { lerTesouro(fontes.baixar(ENDERECO), nomes.toSet(), LocalDate.now(relogio).minusMonths(13)) }
            ?.let { Precos(it.dados, it.antigo) }
    }

    private companion object {
        val VALIDADE: Duration = Duration.ofHours(4)
        const val ENDERECO = "https://www.tesourotransparente.gov.br/ckan/dataset/df56aa42-484a-4a59-8184-7676580c81e3/resource/796d2059-14e9-44e3-80c9-2d9e30b405c1/download/precotaxatesourodireto.csv"
    }
}
class Precos(private val porTitulo: Map<String, List<Ponto>>, val antigo: Boolean) {
    fun de(a: LinhaAplicacao) = noTesouro(a)?.let(porTitulo::get)
}

/** "Tesouro IPCA+ 2045" vira "Tesouro IPCA+|15/05/2045", como no arquivo. null para o que não é do Tesouro. */
fun noTesouro(a: LinhaAplicacao): String? {
    val vencimento = a.vencimento?.takeIf { a.nome.startsWith("Tesouro ") } ?: return null
    return "${a.nome.removeSuffix(" ${vencimento.year}").replace("com juros", "com Juros Semestrais")}|${vencimento.format(BR)}"
}

/** Função pura. Uma linha por título e dia, com `;` entre as colunas e vírgula nos centavos. */
fun lerTesouro(arquivo: String, titulos: Set<String>, desde: LocalDate): Map<String, List<Ponto>> {
    val linhas = arquivo.lineSequence().iterator()
    val colunas = linhas.next().removePrefix("\uFEFF").split(";").map { it.trim() }
    val (tipo, vencimento, data, preco) = listOf("Tipo Titulo", "Data Vencimento", "Data Base", "PU Base Manha").map { nome -> colunas.indexOf(nome).also { check(it >= 0) { "O arquivo do Tesouro mudou: falta a coluna $nome." } } }
    val achados = titulos.associateWith { mutableListOf<Ponto>() }
    for (linha in linhas) {
        val c = linha.split(";")
        if (c.size < colunas.size) continue
        val pontos = achados["${c[tipo].trim()}|${c[vencimento].trim()}"] ?: continue
        val dia = LocalDate.parse(c[data].trim(), BR)
        val n = c[preco].trim().replace(".", "").replace(",", ".").toDoubleOrNull() ?: continue
        if (dia >= desde && n > 0) pontos += Ponto(dia, n)
    }
    check(achados.values.any { it.isNotEmpty() }) { "O arquivo do Tesouro não tem os títulos da carteira." }
    return achados.filterValues { it.isNotEmpty() }.mapValues { (_, p) -> p.sortedBy { it.data } }
}

private val BR = DateTimeFormatter.ofPattern("dd/MM/yyyy")
