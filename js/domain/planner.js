import { GRADE, DOMINGO } from './curriculo.js';
import { somaDias, diaSemana } from './datas.js';

// Gera a semana (segunda = inicio). Vêm primeiro as matérias com menos blocos JÁ CONCLUÍDOS,
// de modo que o que não coube ou não foi feito reaparece antes, sem perder a sequência.
export function gerarSemana(inicio, { disciplinas, materias, areasDe, planejamentos }) {
  const feitos = new Map();
  for (const p of planejamentos) if (p.concluido && p.data < inicio && p.materia_id) feitos.set(p.materia_id, (feitos.get(p.materia_id) || 0) + 1);
  const filas = new Map(), pos = new Map(), itens = [];
  const proxima = (d) => {
    if (!filas.has(d.id)) {
      filas.set(d.id, materias.filter((m) => m.disciplina_id === d.id && !m.concluida_em)
        .sort((a, b) => (feitos.get(a.id) || 0) - (feitos.get(b.id) || 0) || a.ordem - b.ordem));
    }
    const f = filas.get(d.id), i = pos.get(d.id) || 0; pos.set(d.id, i + 1);
    return f.length ? f[i % f.length] : null;
  };
  GRADE.forEach((blocos, dia) => {
    let min = 0, ordem = 0;
    for (const [nome, dur] of blocos) {
      const d = disciplinas.find((x) => x.nome === nome);
      if (d) {
        const m = proxima(d), areas = areasDe(d.id);
        itens.push({ data: somaDias(inicio, dia), horario: faixa(min, dur), tipo: 'estudo', disciplina_id: d.id, materia_id: m?.id ?? null,
          area_id: areas[0] ?? null, duracao_min: dur, ordem: ordem++ });
      }
      min += dur;
    }
  });
  let min = 0;
  DOMINGO.forEach(([tipo, dur], i) => { itens.push({ data: somaDias(inicio, 6), horario: faixa(min, dur), tipo, duracao_min: dur, ordem: i }); min += dur; });
  return itens;
}
const duracao = (min) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
// período relativo ao início do estudo no dia (o usuário pode trocar por horários reais)
const faixa = (min, dur) => `${duracao(min)}–${duracao(min + dur)} do dia`;
export const ehDomingo = (data) => diaSemana(data) === 6;
