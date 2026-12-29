package painel.common

import java.util.concurrent.Callable
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors

/** Faz todos ao mesmo tempo e devolve na mesma ordem. Se um falhar, a falha sobe. */
fun <T, R> Collection<T>.emParalelo(fn: (T) -> R): List<R> = Executors.newVirtualThreadPerTaskExecutor().use { executor ->
    val pedidos = map { executor.submit(Callable { fn(it) }) }
    try { pedidos.map { it.get() } } catch (e: ExecutionException) { throw e.cause ?: e }
}
