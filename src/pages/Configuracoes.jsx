
import React, { useContext, useState, useRef, useEffect } from 'react';
import imageCompression from 'browser-image-compression';
import { fileToBase64 } from '../utils/imageUtils';
import { AppContext } from '../context/AppContext.jsx';
import ConfiguracaoLembretes from '../components/ConfiguracaoLembretes';
import {
  ArrowLeft, Pencil, ShoppingCart, Plus, Trash2, Save, Briefcase, User, Bell, Share2
} from 'lucide-react';
import { conexaoAtual } from '../supabase';
import { gerarLinkConvite } from '../services/conexaoSupabase';
import { adicionarItemCatalogo } from '../services/catalogoService';

export default function Configuracoes({ setTela, salvarConfiguracoes, handleSair }) {
  const { user, perfil, setPerfil, gradText, gradBtn, definirTipoPerfil, salvandoPerfil } = useContext(AppContext);
  const funcionario = perfil.tipoConta === 'funcionario';
  const [preparandoFoto, setPreparandoFoto] = useState(false);
  const [erroFoto, setErroFoto] = useState('');
  const [mostrarNotificacoes, setMostrarNotificacoes] = useState(false);
  const [avisoConvite, setAvisoConvite] = useState('');
  const [novoProduto, setNovoProduto] = useState('');
  const [novoAcessorio, setNovoAcessorio] = useState('');
  const [avisoProduto, setAvisoProduto] = useState('');
  const [avisoAcessorio, setAvisoAcessorio] = useState('');
  const pedidoFoto = useRef(0);
  useEffect(() => () => { pedidoFoto.current += 1; }, [user?.id]);

  const selecionarFoto = async evento => {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    const pedido = ++pedidoFoto.current;
    setErroFoto('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)) {
      setErroFoto('Escolha uma foto ou logo em JPEG, PNG ou WebP.');
      return;
    }
    setPreparandoFoto(true);
    try {
      const imagem = await imageCompression(arquivo, { maxSizeMB: 0.15, maxWidthOrHeight: 600,
        useWebWorker: true, fileType: arquivo.type === 'image/png' ? 'image/png' : 'image/jpeg' });
      const preview = await fileToBase64(imagem);
      if (pedido !== pedidoFoto.current) return;
      setPerfil(prev => ({ ...prev, fotoPerfilNova: imagem, fotoPerfilUrl: preview, fotoPerfilRemover: false }));
    } catch {
      if (pedido === pedidoFoto.current) setErroFoto('Não foi possível preparar esta imagem. Tente outra foto.');
    } finally { if (pedido === pedidoFoto.current) setPreparandoFoto(false); }
  };

  const alternarTipoConta = async (novoTipo) => {
    if (!user) {
      alert('Você precisa estar conectado para alterar o tipo de conta.');
      return;
    }

    try {
      await definirTipoPerfil(novoTipo);
      alert('Tipo de conta alterado para: ' + novoTipo);
    } catch (e) {
      console.error('Erro inesperado ao alterar tipo de conta:', e);
      alert('Erro ao alterar tipo de conta: ' + (e.message || 'Erro inesperado'));
    }
  };

  // Link para outro piscineiro testar com a própria conta: ele cria o login
  // dele e só enxerga os clientes dele. O link nunca carrega chave secreta.
  const convidarPiscineiro = async () => {
    setAvisoConvite('');
    let link;
    try {
      link = gerarLinkConvite(conexaoAtual, window.location.href);
    } catch {
      setAvisoConvite('Não consegui gerar o link de convite agora. Tente de novo.');
      return;
    }
    const texto = 'Testa o app Mão Na Água pra gerenciar seus clientes de piscina. É só criar sua conta com seu email e senha:';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Mão Na Água', text: texto, url: link });
        return;
      }
      throw new Error('sem compartilhamento');
    } catch (erro) {
      if (erro?.name === 'AbortError') return; // pessoa cancelou o compartilhamento
      try {
        await navigator.clipboard.writeText(`${texto} ${link}`);
        setAvisoConvite('Link de convite copiado. É só colar no WhatsApp de quem vai testar.');
      } catch {
        setAvisoConvite(`Copie este link e envie para quem vai testar: ${link}`);
      }
    }
  };

  // O item novo aparece no topo da lista na hora; vazio ou repetido avisa.
  // A lista só fica guardada depois de tocar em SALVAR ALTERAÇÕES.
  const addProduto = () => {
    const resultado = adicionarItemCatalogo(perfil.listaProdutos, novoProduto, 'produto');
    if (resultado.erro) {
      setAvisoProduto(resultado.erro);
      return;
    }
    setPerfil(prev => ({ ...prev, listaProdutos: resultado.lista }));
    setNovoProduto('');
    setAvisoProduto(`“${resultado.adicionado}” adicionado no topo da lista. Toque em SALVAR ALTERAÇÕES para guardar.`);
  };

  const addAcessorio = () => {
    const resultado = adicionarItemCatalogo(perfil.listaAcessorios, novoAcessorio, 'acessório');
    if (resultado.erro) {
      setAvisoAcessorio(resultado.erro);
      return;
    }
    setPerfil(prev => ({ ...prev, listaAcessorios: resultado.lista }));
    setNovoAcessorio('');
    setAvisoAcessorio(`“${resultado.adicionado}” adicionado no topo da lista. Toque em SALVAR ALTERAÇÕES para guardar.`);
  };

  const aoTeclarEnter = adicionar => evento => {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      adicionar();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 p-6 text-zinc-900 dark:text-zinc-100 max-w-md mx-auto font-sans transition-colors duration-300 pb-20">
      <header className="flex items-center gap-3 mb-10">
        <button onClick={() => setTela('lista')} className="p-2 text-zinc-500 dark:text-zinc-400 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <ArrowLeft size={20} />
        </button>
        <h2 className={`flex-1 min-w-0 text-xl sm:text-2xl font-black ${gradText}`}>Configurações</h2>
        <button type="button" aria-label="Notificações" title="Notificações" aria-expanded={mostrarNotificacoes} aria-controls="configuracao-notificacoes" onClick={() => setMostrarNotificacoes(atual => !atual)} className="shrink-0 p-2.5 rounded-xl border border-teal-300 dark:border-teal-700 bg-white dark:bg-zinc-900 text-teal-700 dark:text-teal-400"><Bell size={20} aria-hidden="true" /></button>
      </header>

      <div className="space-y-8">
        <div id="configuracao-notificacoes" hidden={!mostrarNotificacoes}>
          {mostrarNotificacoes && <ConfiguracaoLembretes key={user?.id} />}
        </div>
        <section className="bg-white dark:bg-zinc-900 p-6 rounded-[1.5rem] border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-sm text-zinc-800 dark:text-zinc-200 mb-6 flex items-center gap-2 uppercase tracking-widest">
            <Pencil size={16} className="text-teal-500" /> Perfil Profissional
          </h3>
          <div className="space-y-5">
            <div className="space-y-3">
              <p className="text-xs font-bold text-teal-600 dark:text-teal-400">Foto de perfil ou logo</p>
              <div className="flex items-center gap-4">
                {perfil.fotoPerfilUrl
                  ? <img src={perfil.fotoPerfilUrl} alt="Sua foto ou logo" className="w-20 h-20 rounded-2xl object-contain bg-slate-50 border border-zinc-200 p-1" />
                  : <div className="w-20 h-20 rounded-2xl bg-slate-100 dark:bg-zinc-800 flex items-center justify-center"><User size={32} className="text-teal-500" /></div>}
                <div className="flex-1 space-y-2">
                  <label className="block text-sm font-bold text-teal-600 cursor-pointer">
                    {preparandoFoto ? 'Preparando imagem...' : 'Escolher foto ou logo'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Escolher foto ou logo" disabled={preparandoFoto || salvandoPerfil} onChange={selecionarFoto} className="block w-full mt-2 text-xs" />
                  </label>
                  {(perfil.fotoPerfilUrl || perfil.fotoPerfilCaminho) && <button type="button" disabled={salvandoPerfil || preparandoFoto} onClick={() => setPerfil(prev => ({ ...prev, fotoPerfilNova: null, fotoPerfilUrl: '', fotoPerfilRemover: true }))} className="text-xs text-rose-500">Remover imagem</button>}
                </div>
              </div>
              <p className="text-xs text-zinc-500">{funcionario ? 'Sua empresa gerencia clientes, rotas e relatórios. Aqui você pode alterar sua foto de perfil.' : 'A imagem aparecerá nos relatórios junto com seu nome profissional ou da empresa. Toque em Salvar alterações para confirmar.'}</p>
              {erroFoto && <p role="alert" className="text-xs text-rose-500">{erroFoto}</p>}
            </div>
            {!funcionario && <><div className="space-y-2">
              <span className="text-[10px] font-black text-teal-600 dark:text-teal-500 uppercase tracking-widest ml-1">Nome da Empresa</span>
              <input value={perfil.empresa || ''} onChange={e => setPerfil({ ...perfil, empresa: e.target.value })} className="w-full bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl outline-none focus:border-teal-400 text-sm font-bold" />
            </div>
            <div className="space-y-2">
              <span className="text-[10px] font-black text-teal-600 dark:text-teal-500 uppercase tracking-widest ml-1">Sua Cidade / Estado</span>
              <input value={perfil.cidade || ''} onChange={e => setPerfil({ ...perfil, cidade: e.target.value })} placeholder="Ex: Jataí - GO" className="w-full bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl outline-none focus:border-teal-400 text-sm font-bold" />
            </div>
            </>}
          </div>
        </section>

        {!funcionario && <><section className="bg-white dark:bg-zinc-900 p-6 rounded-[1.5rem] border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-sm mb-4 uppercase tracking-wider text-teal-600 flex items-center gap-2">
            <ShoppingCart size={16} /> Meus Produtos
          </h3>
          <div className="space-y-3">
            <div className="flex gap-2">
              <input id="novoProdInput" type="text" placeholder="Ex: Cloro 10kg" value={novoProduto} onChange={e => { setNovoProduto(e.target.value); setAvisoProduto(''); }} onKeyDown={aoTeclarEnter(addProduto)} enterKeyHint="done" className="flex-1 min-w-0 bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 rounded-xl text-sm outline-none focus:border-teal-400" />
              <button type="button" aria-label="Adicionar produto" onClick={addProduto} className="bg-teal-500 text-white p-3 rounded-xl shrink-0">
                <Plus size={20} />
              </button>
            </div>
            {avisoProduto && <p role="status" aria-live="polite" className="text-xs text-teal-600 dark:text-teal-400">{avisoProduto}</p>}
            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1 scrollbar-hide border-t border-zinc-50 dark:border-zinc-800 mt-2 pt-3">
              {(perfil.listaProdutos || []).map((p, i) => (
                <div key={i} className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-xl text-[11px] font-medium">
                  <span className="text-zinc-700 dark:text-zinc-300">{p}</span>
                  <input aria-label={`Preço de ${p}`} type="number" min="0" step="0.01" placeholder="Preço R$" value={perfil.precosProdutos?.[p] ?? ''} onChange={e => { const valor = e.target.value; setPerfil(prev => ({ ...prev, precosProdutos: { ...prev.precosProdutos, [p]: valor === '' ? null : Number(valor) } })); }} className="w-24 min-w-0 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 text-xs" />
                  <button type="button" aria-label={`Remover ${p}`} onClick={() => setPerfil(prev => ({ ...prev, listaProdutos: prev.listaProdutos.filter((_, idx) => idx !== i) }))} className="text-rose-400 hover:text-rose-600">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-zinc-900 p-6 rounded-[1.5rem] border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-sm mb-4 uppercase tracking-wider text-teal-600 flex items-center gap-2">
            <Briefcase size={16} /> Meus Acessórios
          </h3>
          <div className="flex gap-2">
            <input id="novoAcessInput" type="text" placeholder="Ex: Aspirador" value={novoAcessorio} onChange={e => { setNovoAcessorio(e.target.value); setAvisoAcessorio(''); }} onKeyDown={aoTeclarEnter(addAcessorio)} enterKeyHint="done" className="flex-1 min-w-0 bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 p-3 rounded-xl text-sm outline-none focus:border-teal-400" />
            <button type="button" aria-label="Adicionar acessório" onClick={addAcessorio} className="bg-teal-500 text-white p-3 rounded-xl shrink-0">
              <Plus size={20} />
            </button>
          </div>
          {avisoAcessorio && <p role="status" aria-live="polite" className="text-xs text-teal-600 dark:text-teal-400 mt-2">{avisoAcessorio}</p>}
          <div className="flex flex-wrap gap-2 mt-3">
            {(perfil.listaAcessorios || []).map((item, i) => (
              <div key={i} className="flex items-center gap-2 bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 px-3 py-2 rounded-xl text-[11px] font-medium">
                <span>{item}</span>
                <input aria-label={`Preço de ${item}`} type="number" min="0" step="0.01" placeholder="Preço R$" value={perfil.precosAcessorios?.[item] ?? ''} onChange={e => { const valor = e.target.value; setPerfil(prev => ({ ...prev, precosAcessorios: { ...prev.precosAcessorios, [item]: valor === '' ? null : Number(valor) } })); }} className="w-24 min-w-0 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 text-xs" />
                <button type="button" aria-label={`Remover ${item}`} onClick={() => setPerfil(prev => ({ ...prev, listaAcessorios: prev.listaAcessorios.filter((_, idx) => idx !== i) }))} className="text-rose-400 hover:text-rose-600">
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white dark:bg-zinc-900 p-6 rounded-[1.5rem] border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-sm text-zinc-800 dark:text-zinc-200 mb-4 flex items-center gap-2 uppercase tracking-widest">
            <Briefcase size={16} className="text-sky-500" /> Tipo de Conta
          </h3>
          <div className="flex gap-2">
            <button
              onClick={() => alternarTipoConta('autonomo')}
              className={`flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${perfil.tipoConta === 'autonomo' ? 'bg-teal-500 text-white shadow-lg' : 'bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-teal-500'}`}
            >
              <User size={16} /> Autônomo
            </button>
            <button
              onClick={() => alternarTipoConta('empresa')}
              className={`flex-1 py-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 transition-all ${perfil.tipoConta === 'empresa' ? 'bg-sky-500 text-white shadow-lg' : 'bg-slate-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 text-zinc-500 hover:text-sky-500'}`}
            >
              <Briefcase size={16} /> Empresa
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-zinc-900 p-6 rounded-[1.5rem] border border-zinc-200 dark:border-zinc-800 shadow-sm">
          <h3 className="font-bold text-sm text-zinc-800 dark:text-zinc-200 mb-4 flex items-center gap-2 uppercase tracking-widest">
            <Share2 size={16} className="text-teal-500" /> Convidar outro piscineiro
          </h3>
          <p className="text-xs text-zinc-500 mb-4">Envie o link para outro piscineiro testar o app. Ele cria a própria conta com email e senha e só enxerga os clientes dele — os seus continuam só seus.</p>
          <button type="button" onClick={convidarPiscineiro} className="w-full py-3 rounded-xl font-bold text-xs bg-teal-500 text-white shadow-lg flex items-center justify-center gap-2">
            <Share2 size={16} /> ENVIAR LINK DE CONVITE
          </button>
          {avisoConvite && <p role="status" aria-live="polite" className="text-xs text-teal-600 dark:text-teal-400 mt-3 break-all">{avisoConvite}</p>}
        </section>

        </>}
        <button onClick={salvarConfiguracoes} disabled={salvandoPerfil || preparandoFoto} className={`w-full py-4 rounded-xl font-bold ${gradBtn} flex items-center justify-center gap-2 disabled:opacity-50`}>
          <Save size={20} /> {salvandoPerfil ? 'SALVANDO...' : 'SALVAR ALTERAÇÕES'}
        </button>

        <button onClick={handleSair} className="w-full py-4 text-rose-500 font-bold border border-rose-200 dark:border-rose-900/30 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-900/10 transition-colors">
          SAIR DA CONTA
        </button>
      </div>
    </div>
  );
}
