import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarEnderecoSupabase,
  validarChavePublica,
  testarConexaoSupabase,
  lerConexaoSalva,
  salvarConexao,
  limparConexaoSalva,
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
