import test from 'node:test';
import assert from 'node:assert/strict';
import { adicionarItemCatalogo } from '../src/services/catalogoService.js';

test('item novo entra no início da lista, visível de imediato', () => {
  const resultado = adicionarItemCatalogo(['CLORO 1 KL', 'BARRILHA'], '  Sulfato   de alumínio ', 'produto');
  assert.equal(resultado.erro, null);
  assert.equal(resultado.adicionado, 'Sulfato de alumínio');
  assert.deepEqual(resultado.lista, ['Sulfato de alumínio', 'CLORO 1 KL', 'BARRILHA']);
});

test('nome vazio avisa em vez de falhar em silêncio', () => {
  const resultado = adicionarItemCatalogo(['ESCOVA PRA PISCINA'], '   ', 'acessório');
  assert.equal(resultado.adicionado, null);
  assert.match(resultado.erro, /Digite o nome do acessório/);
  assert.deepEqual(resultado.lista, ['ESCOVA PRA PISCINA']);
});

test('duplicado é recusado sem diferenciar maiúsculas nem acentos', () => {
  const resultado = adicionarItemCatalogo(['CLORO BALDE 10 KL'], 'cloro balde 10 kl', 'produto');
  assert.equal(resultado.adicionado, null);
  assert.match(resultado.erro, /já está na lista/);
  assert.deepEqual(resultado.lista, ['CLORO BALDE 10 KL']);
  assert.match(adicionarItemCatalogo(['ÁCIDO'], 'acido', 'produto').erro, /já está na lista/);
});

test('lista ausente ou inválida não quebra a adição', () => {
  assert.deepEqual(adicionarItemCatalogo(undefined, 'ASPIRADOR', 'acessório').lista, ['ASPIRADOR']);
  assert.deepEqual(adicionarItemCatalogo(null, 'PENEIRA', 'acessório').lista, ['PENEIRA']);
});
