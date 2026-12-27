// Conexão com o Supabase informada pelo usuário no próprio aparelho.
//
// Quando o build não traz VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY
// (caso do GitHub Pages), o app pede o endereço do projeto e a chave pública
// uma única vez, testa a conexão e guarda somente neste navegador. Nunca
// aceita chave secreta/service_role: ela não pode ir para o navegador.

export const CHAVE_CONEXAO_SALVA = 'mao-na-agua:conexao-supabase';

const REF_PROJETO = /^[a-z0-9]{16,}$/;

function erroConexao(mensagem) {
  const erro = new Error(mensagem);
  erro.name = 'ErroConexaoSupabase';
  return erro;
}

// Aceita as variantes que as pessoas realmente copiam: endereço com ou sem
// https://, com barra no fim, com sufixo de API (/auth/v1, /rest/v1...),
// link do painel do Supabase e a referência pura do projeto.
export function normalizarEnderecoSupabase(entrada) {
  const texto = String(entrada || '').trim();
  if (!texto) {
    throw erroConexao('Cole o endereço do projeto (Project URL). Ele fica no painel do Supabase, em Project Settings → API. O formato é https://seu-projeto.supabase.co');
  }

  // Referência pura do projeto, ex.: abcdefghijklmnopqrst
  if (REF_PROJETO.test(texto)) return `https://${texto}.supabase.co`;

  // Uma palavra só, sem ponto: quase sempre é o nome do projeto.
  if (!texto.includes('.') && !texto.includes('/')) {
    throw erroConexao('Isso parece o nome do projeto, não o endereço dele. Cole o Project URL, no formato https://seu-projeto.supabase.co — ele fica no painel do Supabase, em Project Settings → API.');
  }

  let url;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(texto) ? texto : `https://${texto}`);
  } catch {
    throw erroConexao('Não consegui entender esse endereço. Cole o Project URL no formato https://seu-projeto.supabase.co — ele fica no painel do Supabase, em Project Settings → API.');
  }

  // Link do painel: https://supabase.com/dashboard/project/<ref>/...
  if (url.hostname === 'supabase.com' || url.hostname === 'www.supabase.com') {
    const partes = url.pathname.split('/').filter(Boolean);
    const indice = partes.indexOf('project');
    const ref = indice >= 0 ? partes[indice + 1] : null;
    if (ref && REF_PROJETO.test(ref)) return `https://${ref}.supabase.co`;
    throw erroConexao('Esse é um link do painel do Supabase, mas sem o projeto. Abra o projeto no painel e copie o Project URL em Project Settings → API, no formato https://seu-projeto.supabase.co');
  }

  if (!/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname)) {
    throw erroConexao('Esse endereço não é de um projeto do Supabase. Cole o Project URL no formato https://seu-projeto.supabase.co — ele fica no painel do Supabase, em Project Settings → API.');
  }

  // Descarta caminho de API, query e fragmento: só a origem do projeto.
  return `https://${url.hostname.toLowerCase()}`;
}

function papelDaChaveJwt(chave) {
  const partes = chave.split('.');
  if (partes.length !== 3) return null;
  try {
    const base64 = partes[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
    return JSON.parse(json)?.role || null;
  } catch {
    return null;
  }
}

export function validarChavePublica(entrada) {
  const chave = String(entrada || '').trim().replace(/\s+/g, '');
  if (!chave) {
    throw erroConexao('Cole a chave pública (publishable/anon key). Ela fica no painel do Supabase, em Project Settings → API Keys.');
  }
  if (/^sb_secret_/i.test(chave) || /service[_-]?role/i.test(chave) || papelDaChaveJwt(chave) === 'service_role') {
    throw erroConexao('Essa é a chave secreta (service_role/secret). Ela nunca pode ser usada no navegador. Cole a chave pública (publishable/anon key), em Project Settings → API Keys no painel do Supabase.');
  }
  if (/^sb_publishable_/i.test(chave)) return chave;
  if (/^eyJ[\w-]+\.[\w-]+\.[\w-]+$/.test(chave)) {
    const papel = papelDaChaveJwt(chave);
    if (papel && papel !== 'anon') {
      throw erroConexao('Essa chave não é a pública (anon). Cole a chave pública (publishable/anon key), em Project Settings → API Keys no painel do Supabase.');
    }
    return chave;
  }
  throw erroConexao('Essa chave não parece a chave pública do Supabase. Cole a publishable/anon key, em Project Settings → API Keys no painel do Supabase.');
}

export function lerConexaoSalva(armazenamento = globalThis.localStorage) {
  try {
    const bruto = armazenamento?.getItem(CHAVE_CONEXAO_SALVA);
    if (!bruto) return null;
    const dados = JSON.parse(bruto);
    return {
      url: normalizarEnderecoSupabase(dados?.url),
      chave: validarChavePublica(dados?.chave),
    };
  } catch {
    return null;
  }
}

export function salvarConexao({ url, chave }, armazenamento = globalThis.localStorage) {
  armazenamento?.setItem(CHAVE_CONEXAO_SALVA, JSON.stringify({ url, chave }));
}

export function limparConexaoSalva(armazenamento = globalThis.localStorage) {
  try { armazenamento?.removeItem(CHAVE_CONEXAO_SALVA); } catch { /* sem armazenamento */ }
}

// Testa de verdade antes de abrir o login: o endpoint de autenticação com a
// chave pública separa projeto alcançável, chave recusada e projeto
// inalcançável (endereço errado ou projeto pausado).
export async function testarConexaoSupabase({ url, chave, fetcher = fetch, timeoutMs = 10000 }) {
  const abortar = new AbortController();
  const timer = setTimeout(() => abortar.abort(), timeoutMs);
  let resposta;
  try {
    resposta = await fetcher(`${url}/auth/v1/settings`, {
      headers: { apikey: chave, Authorization: `Bearer ${chave}` },
      signal: abortar.signal,
    });
  } catch (erro) {
    if (erro?.name === 'AbortError') {
      throw erroConexao('A conexão demorou demais para responder. Confira sua internet e tente de novo. Se continuar, o projeto pode estar pausado no Supabase — abra o painel do Supabase e restaure o projeto, se for o caso.');
    }
    throw erroConexao('Não consegui alcançar esse projeto. Confira o endereço (Project URL) e sua internet. Se o endereço estiver certo, o projeto pode estar pausado no Supabase — abra o painel do Supabase e restaure o projeto, se for o caso.');
  } finally {
    clearTimeout(timer);
  }

  if (resposta.ok) return true;
  if (resposta.status === 401 || resposta.status === 403) {
    throw erroConexao('O projeto respondeu, mas recusou essa chave. Confira se colou a chave pública (publishable/anon key) desse mesmo projeto, em Project Settings → API Keys no painel do Supabase.');
  }
  if (resposta.status === 404) {
    throw erroConexao('Esse endereço não encontrou um projeto do Supabase. Confira o Project URL em Project Settings → API no painel do Supabase.');
  }
  throw erroConexao(`O projeto respondeu com erro (${resposta.status}). Tente de novo em alguns minutos; se continuar, confira no painel do Supabase se o projeto está ativo.`);
}

// ---------------------------------------------------------------------------
// Conexão embutida (build) x conexão salva (aparelho) x link de convite
//
// Para outro piscineiro testar sem ver a tela de conexão, o caminho principal
// é o build trazer VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY: o app
// abre direto no login/cadastro. Enquanto essas variáveis não existem no
// GitHub, o link de convite leva a conexão (só a chave PÚBLICA) no fragmento
// (#) do endereço; ao abrir, ela é salva neste navegador e o fragmento é
// removido da barra de endereço antes de mostrar o login/cadastro.
// ---------------------------------------------------------------------------

export const CHAVE_CONVITE_CADASTRO = 'mao-na-agua:convite-cadastro';

// Decide qual conexão vale: embutida no build primeiro; salva no aparelho
// como reserva (inclusive se a embutida estiver inválida, para o dono nunca
// ficar trancado fora do próprio app). Sem nenhuma, origem é null e quem
// chama mostra a tela de conexão.
export function resolverConexao({ urlAmbiente, chaveAmbiente, armazenamento = globalThis.localStorage } = {}) {
  if (urlAmbiente && chaveAmbiente) {
    try {
      return {
        origem: 'ambiente',
        url: normalizarEnderecoSupabase(urlAmbiente),
        chave: validarChavePublica(chaveAmbiente),
      };
    } catch {
      // Variável embutida inválida (ex.: chave secreta colada por engano):
      // ignora e cai para a conexão salva / tela de conexão.
    }
  }
  const salva = lerConexaoSalva(armazenamento);
  if (salva) return { origem: 'salva', ...salva };
  return { origem: null, url: null, chave: null };
}

function codificarConvite(conexao) {
  const json = JSON.stringify({ u: conexao.url, k: conexao.chave });
  return btoa(json).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodificarConvite(texto) {
  const base64 = texto.replace(/-/g, '+').replace(/_/g, '/');
  const json = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  const dados = JSON.parse(json);
  return {
    url: normalizarEnderecoSupabase(dados?.u),
    // validarChavePublica recusa service_role/secret: convite nunca carrega
    // chave secreta, nem se alguém montar o link na mão.
    chave: validarChavePublica(dados?.k),
  };
}

// Link para convidar outro piscineiro. Com a conexão embutida no build, o
// link é o endereço limpo do app (ele abre direto no cadastro). Sem ela, o
// link carrega a conexão pública no fragmento, que não vai para servidor
// nenhum e é apagado da barra de endereço ao abrir.
export function gerarLinkConvite(conexao, enderecoAtual) {
  const base = new URL(enderecoAtual);
  base.search = '';
  base.hash = '';
  if (conexao?.origem === 'ambiente') return base.href;
  const validada = {
    url: normalizarEnderecoSupabase(conexao?.url),
    chave: validarChavePublica(conexao?.chave),
  };
  base.hash = `convite=${codificarConvite(validada)}&cadastro=1`;
  return base.href;
}

export function lerConviteDoEndereco(endereco) {
  let url;
  try {
    url = new URL(endereco);
  } catch {
    return { presente: false, conexao: null, cadastro: false, erro: null };
  }
  const parametros = new URLSearchParams(url.hash.replace(/^#/, ''));
  if (!parametros.has('convite')) {
    return { presente: false, conexao: null, cadastro: false, erro: null };
  }
  const cadastro = parametros.get('cadastro') === '1';
  try {
    return { presente: true, conexao: decodificarConvite(parametros.get('convite') || ''), cadastro, erro: null };
  } catch {
    return {
      presente: true,
      conexao: null,
      cadastro,
      erro: 'Esse link de convite não é válido. Peça um link novo para quem te convidou.',
    };
  }
}

// Remove só os parâmetros do convite do fragmento, preservando qualquer
// outro parâmetro que o retorno de login possa ter trazido.
export function enderecoSemConvite(endereco) {
  const url = new URL(endereco);
  const parametros = new URLSearchParams(url.hash.replace(/^#/, ''));
  parametros.delete('convite');
  parametros.delete('cadastro');
  const restante = parametros.toString();
  url.hash = restante ? `#${restante}` : '';
  return url.href;
}

// Aplica o convite ao abrir o app: salva a conexão neste navegador (quando o
// build ainda não traz a conexão embutida) e devolve o endereço limpo para
// quem chama trocar a barra de endereço sem recarregar.
export function aplicarConviteDoEndereco({ endereco, temConexaoEmbutida = false, armazenamento = globalThis.localStorage } = {}) {
  const convite = lerConviteDoEndereco(endereco);
  if (!convite.presente) {
    return { aplicado: false, cadastro: false, erro: null, enderecoLimpo: endereco };
  }
  const enderecoLimpo = enderecoSemConvite(endereco);
  if (!convite.conexao) {
    return { aplicado: false, cadastro: false, erro: convite.erro, enderecoLimpo };
  }
  if (!temConexaoEmbutida) salvarConexao(convite.conexao, armazenamento);
  return { aplicado: true, cadastro: convite.cadastro, erro: null, enderecoLimpo };
}
