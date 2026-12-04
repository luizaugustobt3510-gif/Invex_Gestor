import { describe, it } from 'node:test';
import { strict as assert } from 'node:assert';
import { compraSugeridaAtual, estoqueIdealAbc } from './compraSugerida';

describe('compra sugerida pelo estoque atual', () => {
  it('desconta a quantidade atual do estoque ideal', () => {
    // Curva calculada com estoque 10 (sugeria 90); hoje há 60 em estoque.
    const abc = { estoqueIdeal: 100, estoqueAtual: 10, compraSugerida: 90 };
    assert.equal(compraSugeridaAtual(abc, 60), 40);
  });

  it('não sugere compra quando o estoque atual já cobre o ideal', () => {
    const abc = { estoqueIdeal: 100, estoqueAtual: 10, compraSugerida: 90 };
    assert.equal(compraSugeridaAtual(abc, 100), 0);
    assert.equal(compraSugeridaAtual(abc, 250), 0);
  });

  it('volta a sugerir quando o estoque cai depois do cálculo', () => {
    const abc = { estoqueIdeal: 100, estoqueAtual: 100, compraSugerida: 0 };
    assert.equal(compraSugeridaAtual(abc, 30), 70);
  });

  it('arredonda para cima quantidades quebradas', () => {
    assert.equal(compraSugeridaAtual({ estoqueIdeal: 12.4 }, 2), 11);
  });

  it('reconstrói o ideal de resultados antigos sem estoque ideal', () => {
    const antigo = { compraSugerida: 90, estoqueAtual: 10 };
    assert.equal(estoqueIdealAbc(antigo), 100);
    assert.equal(compraSugeridaAtual(antigo, 60), 40);
  });

  it('sem Curva ABC não há sugestão', () => {
    assert.equal(compraSugeridaAtual(undefined, 5), 0);
  });
});
