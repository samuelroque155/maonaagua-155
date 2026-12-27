import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarEnderecoSupabase,
  validarChavePublica,
  testarConexaoSupabase,
  lerConexaoSalva,
  salvarConexao,
  limparConexaoSalva,
  resolverConexao,
  gerarLinkConvite,
  lerConviteDoEndereco,
  enderecoSemConvite,
  aplicarConviteDoEndereco,
} from '../src/services/conexaoSupabase.js';

const REF = 'abcdefghijklmnopqrst';

test('normaliza as variantes de endereço que as pessoas copiam', () => {
  assert.equal(normalizarEnderecoSupabase(`https://${REF}.supabase.co`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`${REF}.supabase.co`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`https://${REF}.supabase.co/`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`https://${REF}.supabase.co/auth/v1`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`https://${REF}.supabase.co/rest/v1/clientes?select=*`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`https://supabase.com/dashboard/project/${REF}`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`https://supabase.com/dashboard/project/${REF}/settings/api`), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(REF), `https://${REF}.supabase.co`);
  assert.equal(normalizarEnderecoSupabase(`  https://${REF}.supabase.co  `), `https://${REF}.supabase.co`);
});

test('nome do projeto no lugar do endereço gera aviso específico', () => {
  assert.throws(() => normalizarEnderecoSupabase('MaoNaAgua'), /nome do projeto/);
  assert.throws(() => normalizarEnderecoSupabase(''), /Project URL/);
  assert.throws(() => normalizarEnderecoSupabase('https://exemplo.com'), /não é de um projeto do Supabase/);
  assert.throws(() => normalizarEnderecoSupabase('https://supabase.com/dashboard'), /link do painel/);
});

function jwt(papel) {
  const codificar = obj => Buffer.from(JSON.stringify(obj)).toString('base64url');
  return `${codificar({ alg: 'HS256', typ: 'JWT' })}.${codificar({ role: papel })}.assinatura`;
}

test('aceita chave pública e recusa chave secreta', () => {
  assert.equal(validarChavePublica('sb_publishable_abc123'), 'sb_publishable_abc123');
  assert.equal(validarChavePublica(jwt('anon')), jwt('anon'));
  assert.throws(() => validarChavePublica('sb_secret_abc123'), /chave secreta/);
  assert.throws(() => validarChavePublica(jwt('service_role')), /chave secreta/);
  assert.throws(() => validarChavePublica(''), /chave pública/);
  assert.throws(() => validarChavePublica('qualquer-coisa'), /não parece a chave pública/);
});

test('health test separa sucesso, chave recusada e projeto inalcançável', async () => {
  const base = { url: `https://${REF}.supabase.co`, chave: 'sb_publishable_abc123' };
  assert.equal(await testarConexaoSupabase({ ...base, fetcher: async () => ({ ok: true, status: 200 }) }), true);
  await assert.rejects(
    testarConexaoSupabase({ ...base, fetcher: async () => ({ ok: false, status: 401 }) }),
    /recusou essa chave/,
  );
  await assert.rejects(
    testarConexaoSupabase({ ...base, fetcher: async () => ({ ok: false, status: 404 }) }),
    /não encontrou um projeto/,
  );
  await assert.rejects(
    testarConexaoSupabase({ ...base, fetcher: async () => { throw new TypeError('Failed to fetch'); } }),
    /Não consegui alcançar esse projeto.*pausado/s,
  );
  await assert.rejects(
    testarConexaoSupabase({
      ...base,
      timeoutMs: 5,
      fetcher: (_url, opcoes) => new Promise((_resolve, reject) => {
        opcoes.signal.addEventListener('abort', () => reject(Object.assign(new Error('abort'), { name: 'AbortError' })));
      }),
    }),
    /demorou demais/,
  );
});

test('conexão salva fica só no armazenamento do navegador e pode ser limpa', () => {
  const memoria = new Map();
  const armazenamento = {
    getItem: chave => memoria.get(chave) ?? null,
    setItem: (chave, valor) => memoria.set(chave, valor),
    removeItem: chave => memoria.delete(chave),
  };
  assert.equal(lerConexaoSalva(armazenamento), null);
  salvarConexao({ url: `https://${REF}.supabase.co`, chave: 'sb_publishable_abc123' }, armazenamento);
  assert.deepEqual(lerConexaoSalva(armazenamento), { url: `https://${REF}.supabase.co`, chave: 'sb_publishable_abc123' });
  limparConexaoSalva(armazenamento);
  assert.equal(lerConexaoSalva(armazenamento), null);
});

function armazenamentoMemoria() {
  const memoria = new Map();
  return {
    getItem: chave => memoria.get(chave) ?? null,
    setItem: (chave, valor) => memoria.set(chave, valor),
    removeItem: chave => memoria.delete(chave),
  };
}

const APP = 'https://samuelroque155.github.io/maonaagua-155/';
const CONEXAO = { url: `https://${REF}.supabase.co`, chave: 'sb_publishable_abc123' };

test('conexão embutida no build vence a salva e pula a tela de conexão', () => {
  const armazenamento = armazenamentoMemoria();
  salvarConexao({ url: 'https://outroprojeto123456.supabase.co', chave: 'sb_publishable_salva' }, armazenamento);
  const resolvida = resolverConexao({
    urlAmbiente: CONEXAO.url,
    chaveAmbiente: CONEXAO.chave,
    armazenamento,
  });
  assert.deepEqual(resolvida, { origem: 'ambiente', ...CONEXAO });
});

test('sem variáveis do build vale a conexão salva; sem nenhuma, origem nula', () => {
  const armazenamento = armazenamentoMemoria();
  assert.deepEqual(
    resolverConexao({ urlAmbiente: '', chaveAmbiente: '', armazenamento }),
    { origem: null, url: null, chave: null },
  );
  salvarConexao(CONEXAO, armazenamento);
  assert.deepEqual(
    resolverConexao({ urlAmbiente: CONEXAO.url, chaveAmbiente: '', armazenamento }),
    { origem: 'salva', ...CONEXAO },
  );
});

test('variável embutida inválida ou secreta não tranca o dono: cai para a salva', () => {
  const armazenamento = armazenamentoMemoria();
  salvarConexao(CONEXAO, armazenamento);
  assert.deepEqual(
    resolverConexao({ urlAmbiente: CONEXAO.url, chaveAmbiente: 'sb_secret_nao_pode', armazenamento }),
    { origem: 'salva', ...CONEXAO },
  );
  assert.equal(
    resolverConexao({ urlAmbiente: 'https://exemplo.com', chaveAmbiente: CONEXAO.chave, armazenamento: armazenamentoMemoria() }).origem,
    null,
  );
});

test('link de convite leva a conexão pública no fragmento e abre no cadastro', () => {
  const link = gerarLinkConvite({ origem: 'salva', ...CONEXAO }, `${APP}?lixo=1#outra-coisa`);
  assert.ok(link.startsWith(`${APP}#convite=`));
  assert.ok(link.endsWith('&cadastro=1'));
  const lido = lerConviteDoEndereco(link);
  assert.equal(lido.presente, true);
  assert.equal(lido.cadastro, true);
  assert.equal(lido.erro, null);
  assert.deepEqual(lido.conexao, CONEXAO);
});

test('com conexão embutida o convite é o endereço limpo do app', () => {
  assert.equal(gerarLinkConvite({ origem: 'ambiente', ...CONEXAO }, `${APP}#convite=x`), APP);
});

test('convite nunca carrega chave secreta, nem gerando nem abrindo', () => {
  assert.throws(
    () => gerarLinkConvite({ origem: 'salva', url: CONEXAO.url, chave: 'sb_secret_abc123' }, APP),
    /chave secreta/,
  );
  const forjado = Buffer.from(JSON.stringify({ u: CONEXAO.url, k: jwt('service_role') })).toString('base64url');
  const lido = lerConviteDoEndereco(`${APP}#convite=${forjado}&cadastro=1`);
  assert.equal(lido.presente, true);
  assert.equal(lido.conexao, null);
  assert.match(lido.erro, /não é válido/);
});

test('abrir o convite salva a conexão, limpa o fragmento e preserva o resto', () => {
  const armazenamento = armazenamentoMemoria();
  const link = `${gerarLinkConvite({ origem: 'salva', ...CONEXAO }, APP)}&access_token=manter`;
  const resultado = aplicarConviteDoEndereco({ endereco: link, armazenamento });
  assert.equal(resultado.aplicado, true);
  assert.equal(resultado.cadastro, true);
  assert.equal(resultado.enderecoLimpo, `${APP}#access_token=manter`);
  assert.deepEqual(lerConexaoSalva(armazenamento), CONEXAO);
  assert.equal(enderecoSemConvite(link), `${APP}#access_token=manter`);
});

test('com conexão embutida o convite é removido sem salvar nada', () => {
  const armazenamento = armazenamentoMemoria();
  const link = gerarLinkConvite({ origem: 'salva', ...CONEXAO }, APP);
  const resultado = aplicarConviteDoEndereco({ endereco: link, temConexaoEmbutida: true, armazenamento });
  assert.equal(resultado.aplicado, true);
  assert.equal(resultado.enderecoLimpo, APP);
  assert.equal(lerConexaoSalva(armazenamento), null);
});

test('endereço sem convite fica intacto e convite inválido não salva', () => {
  const armazenamento = armazenamentoMemoria();
  assert.deepEqual(
    aplicarConviteDoEndereco({ endereco: APP, armazenamento }),
    { aplicado: false, cadastro: false, erro: null, enderecoLimpo: APP },
  );
  const invalido = aplicarConviteDoEndereco({ endereco: `${APP}#convite=%%%&cadastro=1`, armazenamento });
  assert.equal(invalido.aplicado, false);
  assert.match(invalido.erro, /não é válido/);
  assert.equal(invalido.enderecoLimpo, APP);
  assert.equal(lerConexaoSalva(armazenamento), null);
});
