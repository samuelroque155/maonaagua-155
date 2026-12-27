// Catálogos de produtos e acessórios das Configurações.
//
// O item novo entra no INÍCIO da lista: antes ele era acrescentado no fim de
// uma caixa com rolagem e a pessoa não via nada acontecer ao tocar no +.
// Nome vazio ou repetido devolve aviso em vez de falhar em silêncio.

function chaveNome(nome) {
  return String(nome || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function adicionarItemCatalogo(lista, nomeDigitado, rotulo = 'item') {
  const atual = Array.isArray(lista) ? lista : [];
  const nome = String(nomeDigitado || '').trim().replace(/\s+/g, ' ');
  if (!nome) {
    return { lista: atual, adicionado: null, erro: `Digite o nome do ${rotulo} antes de tocar no +.` };
  }
  if (atual.some(item => chaveNome(item) === chaveNome(nome))) {
    return { lista: atual, adicionado: null, erro: `“${nome}” já está na lista.` };
  }
  return { lista: [nome, ...atual], adicionado: nome, erro: null };
}
