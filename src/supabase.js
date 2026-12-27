import { createClient } from "@supabase/supabase-js";
import { Capacitor } from '@capacitor/core';
import { enderecoRetorno, lerRetornoAuth, verificarGoogleDisponivel } from './services/authService';
import { lerConexaoSalva, limparConexaoSalva } from './services/conexaoSupabase';

// Com variáveis de ambiente (hospedagem antiga / Capacitor), comporta-se como
// sempre. Sem elas (GitHub Pages), usa a conexão que o usuário salvou neste
// navegador pela tela de conexão. Este módulo nunca lança erro na importação:
// quem decide mostrar a tela de conexão é o main.jsx, antes de importar o app.
const urlAmbiente = import.meta.env.VITE_SUPABASE_URL;
const chaveAmbiente = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const conexaoSalva = urlAmbiente && chaveAmbiente ? null : lerConexaoSalva();

const supabaseUrl = urlAmbiente || conexaoSalva?.url;
const supabaseKey = chaveAmbiente || conexaoSalva?.chave;

export const usandoConexaoSalva = Boolean(conexaoSalva);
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
