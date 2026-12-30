package painel.integracao

import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import org.springframework.beans.factory.annotation.Autowired
import painel.apoio.Integracao
import painel.common.ErroDePedido
import painel.features.seed.service.SeedService
import java.nio.file.Path
import kotlin.io.path.writeText
import kotlin.test.assertContains
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith

class SeedTest : Integracao() {
    @Autowired lateinit var seed: SeedService
    private val exemplo = Path.of("seeds")

    @Test
    fun `a seed de exemplo entra uma vez e não volta depois de apagada`() {
        assertContains(seed.aplicar("carteira.exemplo.json", exemplo), "aplicada (3 operações")
        assertEquals(3, ler("/painel").path("posicoes").size())
        chamar("DELETE", "/operacoes/${ler("/operacoes").path(0).path("id").asInt()}")
        assertContains(seed.aplicar("carteira.exemplo.json", exemplo), "já foi aplicada")
        assertEquals(2, ler("/operacoes").size())
    }

    @Test
    fun `seed inválida não deixa nada pela metade, e a corrigida entra depois`(@TempDir pasta: Path) {
        fun gravar(vendidas: Int) = pasta.resolve("a.json").writeText("""{"ativos":[{"ticker":"TEST3","nome":"Empresa Teste","classe":"Ação"}],"operacoes":[
            {"data":"2026-01-06","ticker":"TEST3","tipo":"venda","quantidade":$vendidas,"precoUnitario":10},{"data":"2026-01-05","ticker":"TEST3","tipo":"compra","quantidade":5,"precoUnitario":10}]}""")
        gravar(6)
        assertContains(assertFailsWith<ErroDePedido> { seed.aplicar("a.json", pasta) }.message!!, "só havia 5 ")
        assertEquals(0, ler("/operacoes").size())
        gravar(2)
        assertContains(seed.aplicar("a.json", pasta), "aplicada")
    }

    @Test
    fun `sem arquivo ou com dados no banco, a seed não mexe em nada`() {
        assertContains(seed.aplicar("nao-existe.json", exemplo), "começa vazio")
        assertFailsWith<IllegalArgumentException> { seed.aplicar("../.env", exemplo) }
        chamar("POST", "/operacoes", compra)
        assertContains(seed.aplicar("carteira.exemplo.json", exemplo), "já tem dados")
        assertEquals(1, ler("/operacoes").size())
    }
}
