import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import PortaConexao from './components/PortaConexao.jsx'
import {
  lerConexaoSalva,
  testarConexaoSupabase,
  aplicarConviteDoEndereco,
  CHAVE_CONVITE_CADASTRO,
} from './services/conexaoSupabase.js'

if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
    .catch(err => console.log('SW registration failed:', err));
}

const raiz = createRoot(document.getElementById('root'))

function mostrarCarregando(texto = 'Abrindo o Mão Na Água…') {
  raiz.render(
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 text-white font-sans">
      <img src={`${import.meta.env.BASE_URL}icon-512.png`} alt="" className="w-24 h-24 rounded-[1.75rem] mb-6" />
      <p className="text-teal-200/80 font-medium">{texto}</p>
    </div>,
  )
}

async function abrirApp() {
  mostrarCarregando()
  // Import dinâmico: o App (e o cliente Supabase) só são carregados depois
  // que existe uma conexão testada, para nunca cair numa tela em branco.
  const [{ default: App }, { AppProvider }] = await Promise.all([
    import('./App.jsx'),
    import('./context/AppContext.jsx'),
  ])
  raiz.render(
    <StrictMode>
      <AppProvider>
        <App />
      </AppProvider>
    </StrictMode>,
  )
}

function mostrarPortaConexao(inicial, erroInicial = '') {
  raiz.render(
    <StrictMode>
      <PortaConexao
        inicial={inicial}
        erroInicial={erroInicial}
        aoConectar={async () => {
          try {
            await abrirApp()
          } catch {
            mostrarPortaConexao(inicial, 'A conexão foi salva, mas o app não conseguiu abrir agora. Toque em CONECTAR para tentar de novo.')
            throw new Error('Falha ao abrir o app após conectar.')
          }
        }}
      />
    </StrictMode>,
  )
}

async function iniciar() {
  mostrarCarregando()

  const temVariaveisAmbiente = Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  )

  // Link de convite de outro piscineiro: salva a conexão pública neste
  // navegador, apaga o convite da barra de endereço e marca para a tela de
  // login abrir já no cadastro. Com a conexão embutida no build, o convite
  // é só removido do endereço — o app já abre direto no login/cadastro.
  const convite = aplicarConviteDoEndereco({
    endereco: window.location.href,
    temConexaoEmbutida: temVariaveisAmbiente,
  })
  if (convite.enderecoLimpo !== window.location.href) {
    window.history.replaceState(null, '', convite.enderecoLimpo)
  }
  if (convite.cadastro) {
    try { window.sessionStorage.setItem(CHAVE_CONVITE_CADASTRO, '1') } catch { /* sem armazenamento */ }
  }

  if (temVariaveisAmbiente) {
    await abrirApp()
    return
  }

  const salva = lerConexaoSalva()
  if (!salva) {
    mostrarPortaConexao(null, convite.erro || '')
    return
  }

  // Conexão salva também é testada ao abrir; se falhar, volta para o
  // formulário já preenchido, com o erro explicado e como corrigir.
  try {
    mostrarCarregando('Conferindo sua conexão…')
    await testarConexaoSupabase(salva)
    await abrirApp()
  } catch (erro) {
    mostrarPortaConexao(salva, erro?.message || 'Não consegui conferir sua conexão salva. Confira os dados e toque em CONECTAR.')
  }
}

iniciar().catch(() => {
  mostrarPortaConexao(lerConexaoSalva(), 'Algo impediu o app de abrir. Confira a conexão abaixo e toque em CONECTAR para tentar de novo.')
})
