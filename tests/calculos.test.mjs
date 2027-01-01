import test from 'node:test'; import assert from 'node:assert/strict';
import { pct, desempenho, conclusao, tempoDecorrido, tempoPor, fmtTempo } from '../js/domain/calc.js';
import { gerarSemana } from '../js/domain/planner.js';
import { DISCIPLINAS } from '../js/domain/curriculo.js';
import { filtrar } from '../js/domain/analise.js';

test('percentuais e divisão por zero', () => { assert.equal(pct(5, 10), 50); assert.equal(pct(1, 0), 0); assert.equal(pct(20, 200), 10); assert.equal(pct(1, 3), 33.3); });
test('questões sem resultado não contam', () => {
  const d = desempenho([{ id: 1, resultado: 'acerto' }, { id: 2, resultado: 'erro' }, { id: 3, resultado: null }]);
  assert.deepEqual([d.respondidas, d.pctAcerto, d.pctErro], [2, 50, 50]);
});
test('a mesma atividade não soma duas vezes', () => { const a = { id: 'x', d: 1, duracao_seg: 60 }; assert.equal(tempoPor([a, a], (x) => x.d)[0].seg, 60); });
test('matéria repetida conta uma vez', () => {
  const c = conclusao([{ materia_id: 'm', duracao_min: 60, concluido: true }, { materia_id: 'm', duracao_min: 60, concluido: false }]);
  assert.deepEqual([c.materiasPlanejadas, c.materiasConcluidas, c.pctHoras], [1, 0, 50]);
});
test('tempo pausado não conta', () => {
  assert.equal(tempoDecorrido({ status: 'pausado', iniciado_em: '2027-01-01T10:00:00Z', pausado_em: '2027-01-01T10:10:00Z', pausado_ms: 60000 }), 540);
  assert.equal(fmtTempo(624235), '173h 23m 55s');
});
test('semana: 30h, Português ≥4, RLM 2, domingo exclusivo, sequência preservada', () => {
  const disciplinas = DISCIPLINAS.map((d) => ({ id: d.nome, nome: d.nome }));
  const materias = DISCIPLINAS.flatMap((d) => d.materias.map((m, i) => ({ id: `${d.nome}|${i}`, disciplina_id: d.nome, ordem: i })));
  const base = { disciplinas, materias, areasDe: () => [], planejamentos: [] };
  const s = gerarSemana('2027-01-04', base);
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map((n) => s.filter((p) => p.data === `2027-01-${String(4 + n).padStart(2, '0')}`).reduce((t, p) => t + p.duracao_min, 0) / 60), [3, 3, 3, 6, 3, 6, 6]);
  const dias = (n) => new Set(s.filter((p) => p.disciplina_id === n).map((p) => p.data)).size;
  assert.ok(dias('Português') >= 4); assert.equal(dias('Raciocínio Lógico e Matemática'), 2);
  assert.ok(s.filter((p) => p.data === '2027-01-10').every((p) => p.tipo !== 'estudo' && !p.disciplina_id));
  const proxima = gerarSemana('2027-01-11', { ...base, planejamentos: s.map((p) => ({ ...p, concluido: true })) });
  assert.equal(proxima.find((p) => p.disciplina_id === 'Português').materia_id, 'Português|5');
});
test('filtros combinados', () => {
  const r = filtrar({ mes: '2027-01', disciplina: 'd', banca: 'cebraspe', resultado: 'erro' }, { atividades: [], planejamentos: [], areasDe: () => [],
    questoes: [{ id: 1, disciplina_id: 'd', banca_id: 'cebraspe', resultado: 'erro', data_registro: '2027-01-05' }, { id: 2, disciplina_id: 'd', banca_id: 'fgv', resultado: 'erro', data_registro: '2027-01-05' },
      { id: 3, disciplina_id: 'd', banca_id: 'cebraspe', resultado: 'erro', data_registro: '2027-02-05' }] });
  assert.deepEqual(r.questoes.map((q) => q.id), [1]);
});
