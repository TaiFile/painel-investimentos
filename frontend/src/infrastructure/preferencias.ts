// O armazenamento pode estar bloqueado no navegador; aí a escolha vale só nesta visita.
const ler = (chave: string) => { try { return localStorage.getItem(chave) } catch { return null } }
const gravar = (chave: string, valor: string) => { try { localStorage.setItem(chave, valor) } catch { /* segue sem gravar */ } }

export type Tema = 'escuro' | 'claro'
export const preferencias = {
  lerEsconder: () => ler('painel:esconder') === '1',
  gravarEsconder: (v: boolean) => gravar('painel:esconder', v ? '1' : '0'),
  lerTema: (): Tema => (ler('painel:tema') === 'claro' ? 'claro' : 'escuro'),
  gravarTema: (t: Tema) => gravar('painel:tema', t),
  lerDados: (chave: string): unknown => { try { return JSON.parse(ler(`painel:${chave}`) ?? 'null') } catch { return null } },
  gravarDados: (chave: string, valor: unknown) => gravar(`painel:${chave}`, JSON.stringify(valor)),
}
