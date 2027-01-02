package painel.features.atualizacoes.dto

import java.time.Instant

enum class Tarefa(val texto: String) { PRECOS("precos"), RENDIMENTOS("rendimentos"), TESOURO("tesouro") }

/** O que o Claude gravou pelo MCP. */
data class Atualizacao(val ferramenta: String, val em: Instant)
/** [em]: a última vez que deu certo. [erro]: por que a última tentativa falhou, se falhou. */
data class Automatica(val em: Instant?, val erro: String?)
data class Atualizacoes(
    val precos: Automatica?,
    val rendimentos: Automatica?,
    /** O preço dos títulos. null sem nenhum título. */
    val tesouro: Automatica?,
    /** false sem as chaves da Pluggy no .env. */
    val rendimentosLigados: Boolean,
    val claude: Atualizacao?,
)
