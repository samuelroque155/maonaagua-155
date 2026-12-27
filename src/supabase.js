import { createClient } from "@supabase/supabase-js";
import { Capacitor } from '@capacitor/core';
import { enderecoRetorno, lerRetornoAuth, verificarGoogleDisponivel } from './services/authService';
import { resolverConexao, limparConexaoSalva } from './services/conexaoSupabase';

// Conexão embutida no build (variáveis de ambiente) é o caminho principal:
// o app abre direto no login/cadastro, sem tela de conexão — é assim que
// outro piscineiro testa com a própria conta. Sem variáveis, vale a conexão
// salva neste navegador (tela de conexão ou link de convite). Este módulo
// nunca lança erro na importação: quem decide mostrar a tela de conexão é o
// main.jsx, antes de importar o app.
export const conexaoAtual = resolverConexao({
  urlAmbiente: import.meta.env.VITE_SUPABASE_URL,
  chaveAmbiente: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
});

const supabaseUrl = conexaoAtual.url;
const supabaseKey = conexaoAtual.chave;

export const conexaoEmbutida = conexaoAtual.origem === 'ambiente';
export const usandoConexaoSalva = conexaoAtual.origem === 'salva';
export const temConexaoSupabase = Boolean(supabaseUrl && supabaseKey);

export function trocarConexao() {
  limparConexaoSalva();
  window.location.reload();
}

export const authRedirectUrl = enderecoRetorno({
  nativo: Capacitor.isNativePlatform(),
  origem: window.location.origin,
  base: import.meta.env.BASE_URL
});
// Captura o erro antes de o SDK limpar a URL de retorno. Nunca registra tokens.
export const erroRetornoInicial = Capacitor.isNativePlatform() ? null : lerRetornoAuth(window.location.href, authRedirectUrl)?.erro;
export const supabase = temConexaoSupabase ? createClient(supabaseUrl, supabaseKey, {
  auth: {
    flowType: 'pkce',
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: !Capacitor.isNativePlatform()
  }
}) : null;
export const conferirLoginGoogle = () => verificarGoogleDisponivel({ supabaseUrl, publishableKey: supabaseKey });
export async function testarSupabase() {
  if (!supabase) return;
  const { data, error } = await supabase
    .from("teste_conexao")
    .select("*")
    .limit(1);

  if (error) {
    console.log("Resposta do Supabase:", error.message);
    return;
  }

  console.log("Supabase conectado!", data);
}
