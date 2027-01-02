package painel.features.seed.service

import org.springframework.stereotype.Service
import painel.common.Entrada
import painel.features.ativos.service.AtivosService
import painel.features.fechamentos.service.FechamentosService
import painel.features.operacoes.service.OperacoesService
import painel.features.proventos.service.ProventosService
import painel.features.seed.dto.ArquivoDeSeed
import painel.features.seed.repository.SeedRepository
import painel.infrastructure.Escrita
import java.nio.file.Path
import kotlin.io.path.exists
import kotlin.io.path.readText

@Service
class SeedService(
    private val repositorio: SeedRepository, private val escrita: Escrita, private val entrada: Entrada, private val ativos: AtivosService,
    private val operacoes: OperacoesService, private val proventos: ProventosService, private val fechamentos: FechamentosService,
) {
    /**
     * Carrega uma seed uma única vez, e só em banco vazio. Entra tudo ou nada:
     * se um item for inválido, nenhum é gravado. Devolve a frase que vai para o log.
     */
    fun aplicar(arquivo: String, pasta: Path): String {
        if (arquivo.isEmpty()) return "Seed: nenhuma configurada."
        require(Regex("""[\w.-]+\.json""").matches(arquivo)) { "SEED deve ser o nome de um .json da pasta seeds: $arquivo" }
        val caminho = pasta.resolve(arquivo)
        if (!caminho.exists()) return "Seed: $arquivo não existe. O painel começa vazio."
        val s = entrada.ler(entrada.json.readTree(caminho.readText()), ArquivoDeSeed::class.java)

        return escrita.umaPorVez {
            if (repositorio.jaAplicada(arquivo)) return@umaPorVez "Seed: $arquivo já foi aplicada antes."
            if (!ativos.nenhumCadastrado()) return@umaPorVez "Seed: o banco já tem dados. Nada foi alterado."

            s.ativos.forEach { ativos.garantir(it.ticker, it.nome, it.classe) }
            s.operacoes.sortedBy { it.data }.forEach(operacoes::registrar)
            s.proventos.forEach(proventos::registrar)
            s.fechamentos.forEach(fechamentos::registrar)
            repositorio.marcarAplicada(arquivo)
            "Seed: $arquivo aplicada (${s.operacoes.size} operações, ${s.fechamentos.size} fechamentos)."
        }
    }
}
