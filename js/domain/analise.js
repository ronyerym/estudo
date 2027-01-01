// Filtros combináveis e cruzamentos dos Relatórios Analíticos (puro).
import { inicioSemana, somaDias, fimMes } from './datas.js';
import { soma, desempenho, pct, unicos } from './calc.js';

export function intervalo(f) {
  let de = f.de || '0000-01-01', ate = f.ate || '9999-12-31';
  const cruzar = (a, b) => { if (a > de) de = a; if (b < ate) ate = b; };
  if (f.mes) cruzar(`${f.mes}-01`, fimMes(f.mes));
  if (f.semana) cruzar(inicioSemana(f.semana), somaDias(inicioSemana(f.semana), 6));
  return [de, ate];
}
export function filtrar(f, { atividades, planejamentos, questoes, areasDe }) {
  const [de, ate] = intervalo(f);
  const comum = (r, data) => data >= de && data <= ate && (!f.disciplina || r.disciplina_id === f.disciplina) && (!f.materia || r.materia_id === f.materia)
    && (!f.area || areasDe(r.disciplina_id).includes(f.area));
  return {
    atividades: unicos(atividades).filter((a) => comum(a, a.data) && (!f.modalidade || a.modalidade === f.modalidade)),
    planejamentos: planejamentos.filter((p) => comum(p, p.data) && (!f.status || p.concluido === (f.status === 'concluido'))),
    questoes: unicos(questoes).filter((q) => comum(q, q.data_registro) && (!f.banca || q.banca_id === f.banca) && (!f.resultado || q.resultado === f.resultado)),
  };
}
export function porDisciplina(dados) {
  const ids = new Set([...dados.atividades, ...dados.questoes, ...dados.planejamentos].map((x) => x.disciplina_id).filter(Boolean));
  return [...ids].map((id) => {
    const seg = soma(dados.atividades.filter((a) => a.disciplina_id === id), (a) => a.duracao_seg);
    const plan = soma(dados.planejamentos.filter((p) => p.disciplina_id === id), (p) => p.duracao_min) * 60;
    return { id, seg, plan, ...desempenho(dados.questoes.filter((q) => q.disciplina_id === id)) };
  });
}
export const MIN_ANALISE = 10;
export function alertas(linhas) {
  const media = linhas.length ? soma(linhas, (l) => l.seg) / linhas.length : 0;
  const ok = linhas.filter((l) => l.respondidas >= MIN_ANALISE);
  return {
    muitoTempoBaixo: ok.filter((l) => media && l.seg > media && l.pctAcerto < 60),
    poucoTempoErro: ok.filter((l) => l.seg < media && l.pctErro >= 40),
    media,
  };
}
export const questoesPorHora = (l) => l.seg >= 1800 ? Math.round((l.respondidas / (l.seg / 3600)) * 10) / 10 : 0;
export const cumprimento = (seg, minPlan) => pct(seg, minPlan * 60);
