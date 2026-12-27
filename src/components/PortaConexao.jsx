import { useState } from 'react';
import {
  normalizarEnderecoSupabase,
  validarChavePublica,
  testarConexaoSupabase,
  salvarConexao,
} from '../services/conexaoSupabase';

// Tela de conexão mostrada quando o build não traz as variáveis do Supabase
// (GitHub Pages). Pede Project URL + chave pública, testa e só então entrega
// para o app abrir. A conexão fica salva somente neste navegador.
export default function PortaConexao({ inicial, erroInicial = '', aoConectar }) {
  const [endereco, setEndereco] = useState(inicial?.url || '');
  const [chave, setChave] = useState(inicial?.chave || '');
  const [erro, setErro] = useState(erroInicial);
  const [testando, setTestando] = useState(false);

  const conectar = async () => {
    if (testando) return;
    setErro('');
    let conexao;
    try {
      conexao = {
        url: normalizarEnderecoSupabase(endereco),
        chave: validarChavePublica(chave),
      };
    } catch (e) {
      setErro(e.message);
      return;
    }
    setTestando(true);
    try {
      await testarConexaoSupabase(conexao);
      salvarConexao(conexao);
      await aoConectar(conexao);
    } catch (e) {
      setErro(e.message || 'Não foi possível conectar. Confira os dados e tente de novo.');
      setTestando(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center p-6 text-white font-sans relative overflow-hidden">
      <div className="absolute top-[-20%] left-[-10%] w-96 h-96 bg-sky-500 rounded-full mix-blend-screen filter blur-[120px] opacity-20"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-80 h-80 bg-emerald-400 rounded-full mix-blend-screen filter blur-[100px] opacity-20"></div>

      <div className="w-full max-w-sm relative z-10">
        <div className="text-center mb-10">
          <img src={`${import.meta.env.BASE_URL}icon-512.png`} alt="" className="w-24 h-24 mx-auto mb-4 rounded-[1.75rem]" />
          <h1 className="text-5xl font-black mb-2 tracking-tight bg-gradient-to-r from-sky-400 via-teal-400 to-emerald-400 bg-clip-text text-transparent drop-shadow-sm">Mão Na Água</h1>
          <p className="text-teal-200/60 font-medium tracking-widest uppercase text-[10px] mt-3">Plataforma de Gestão Profissional</p>
        </div>

        <div className="bg-zinc-900/60 p-8 rounded-[2rem] border border-zinc-800 shadow-2xl backdrop-blur-md">
          <h2 className="text-xl font-bold mb-3 text-zinc-100">Conectar ao seu banco de dados</h2>
          <p className="text-sm text-zinc-400 leading-relaxed mb-6">
            Cole abaixo o endereço do seu projeto no Supabase e a chave pública.
            Isso é feito uma única vez neste aparelho e fica salvo só neste navegador.
          </p>

          {erro && <p role="alert" aria-live="polite" className="text-sm mb-5 leading-relaxed text-rose-300">{erro}</p>}

          <div className="space-y-5">
            <div>
              <label htmlFor="conexao-url" className="text-[10px] font-bold text-teal-500 uppercase tracking-wider ml-2">Endereço do projeto (Project URL)</label>
              <input
                id="conexao-url"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="https://seu-projeto.supabase.co"
                value={endereco}
                onChange={e => setEndereco(e.target.value)}
                className="w-full bg-zinc-950/80 border border-zinc-800 p-4 rounded-2xl outline-none focus:border-teal-400 text-white transition-colors mt-1"
              />
              <p className="text-xs text-zinc-500 mt-2 ml-2">Formato: https://seu-projeto.supabase.co — fica em Project Settings → API no painel do Supabase.</p>
            </div>
            <div>
              <label htmlFor="conexao-chave" className="text-[10px] font-bold text-teal-500 uppercase tracking-wider ml-2">Chave pública (publishable/anon key)</label>
              <input
                id="conexao-chave"
                type="password"
                autoCapitalize="none"
                autoCorrect="off"
                placeholder="sb_publishable_… ou chave anon"
                value={chave}
                onChange={e => setChave(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') conectar(); }}
                className="w-full bg-zinc-950/80 border border-zinc-800 p-4 rounded-2xl outline-none focus:border-teal-400 text-white transition-colors mt-1"
              />
              <p className="text-xs text-zinc-500 mt-2 ml-2">Fica em Project Settings → API Keys. Nunca cole a chave secreta (service_role/secret).</p>
            </div>

            <button
              disabled={testando}
              onClick={conectar}
              className="w-full py-4 rounded-2xl font-bold mt-6 text-lg bg-gradient-to-r from-sky-500 via-teal-500 to-emerald-500 text-white shadow-lg active:scale-[0.98] transition-all disabled:opacity-50"
            >
              {testando ? 'TESTANDO CONEXÃO…' : 'CONECTAR'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
