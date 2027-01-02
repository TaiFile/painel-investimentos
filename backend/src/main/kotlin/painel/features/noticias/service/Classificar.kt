package painel.features.noticias.service

import painel.common.Classe
import painel.features.ativos.dto.Ativo
import painel.features.ativos.service.semAcento
import painel.features.noticias.dto.Tema

private fun simples(s: String) = semAcento(s).lowercase()
private val BITCOIN = Regex("""\b(bitcoin|btc)\b""")
private val INVESTIMENTO = Regex("""\b(mercados?|onde investir|investi\w*|economia|financas|acoes|acao|bolsa|b3|ibovespa|dividendos?|jcp|renda fixa|renda variavel|tesouro|cdb|lci|lca|debentures?|selic|juros|copom|banco central|inflacao|ipca|dolar|cambio|fiis?|fundos?|fundos? imobiliarios?|etfs?|balancos?|ipo)\b""")
/** Categorias que tiram a notícia do Brasil ou do assunto. */
private val FORA = Regex("""(mundo|global|internacional|politica|esportes?|futebol|entretenimento|turismo|consumo|saude|carreira|the wall street journal|bloomberg|(d?os )?eua|estados unidos|wall street|china|europa|asia|argentina|chile|mexico|cuba|venezuela|russia|ucrania|israel|ira|japao|india|reino unido|alemanha|franca)""")

/** Decide se a notícia entra e em qual aba. null quando não é de investimento no Brasil nem de bitcoin. */
fun classificar(i: ItemRss, soCripto: Boolean): Tema? {
    val titulo = simples(i.titulo)
    val categorias = i.categorias.map(::simples)
    return when {
        BITCOIN.containsMatchIn(titulo) || categorias.any { it == "bitcoin" || it == "btc" } -> Tema.BITCOIN
        soCripto || categorias.any(FORA::matches) -> null
        INVESTIMENTO.containsMatchIn(titulo) || categorias.any(INVESTIMENTO::containsMatchIn) -> Tema.BRASIL
        else -> null
    }
}

/** Palavras que aparecem no nome de muitos papéis e não dizem de qual empresa se trata. */
private val COMUNS = ("acoes acao fundamentos banco brasil brasileira brasileiro companhia industrias industria participacoes holding holdings energia energias eletrica " +
    "eletricas petroleo seguros seguridade alimentos servicos comercio investimentos investimento investments fundo fundos indice index imobiliario imobiliaria logistica responsabilidade limitada resp ltda " +
    "pactual patria teva trend ishares investo hashdex now ibovespa ibov renda dividendos cias empresa grupo nacional geral novo nova real estate capital asset gestao ativo ativos para class").split(" ").toSet()

/**
 * O que procurar no título para saber que a notícia fala daquele ativo: o código e a primeira
 * palavra própria do nome. Na dúvida, fica só o código: melhor faltar que ligar errado.
 */
fun termosDoAtivo(a: Ativo): Regex {
    val marca = Regex("[a-z]{4,}").findAll(simples(a.nome)).map { it.value }.firstOrNull { it !in COMUNS }
    // Nome só de palavras comuns, como "Banco do Brasil", vale inteiro.
    val nome = marca ?: simples(a.nome).split(" s.a", " s/a").first().trim().takeIf { a.classe == Classe.ACAO && ' ' in it }?.let(Regex::escape)
    // "Vale" também é verbo: "vale a pena" não é notícia da empresa.
    return Regex(listOfNotNull(a.ticker.lowercase(), nome).joinToString("|", """\b(""", """)\b(?! (a pena|mais|menos|para|do que|investir|comprar)\b)"""))
}
fun Regex.citadoEm(titulo: String) = containsMatchIn(simples(titulo))
