// Regras de cálculo puras (sem interface e sem banco).
import { inicioSemana, mesDe } from './datas.js';
export const pct = (parte, total) => total > 0 ? Math.round((parte / total) * 1000) / 10 : 0;
export const fmtPct = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
export const soma = (lista, f) => lista.reduce((t, x) => t + (Number(f(x)) || 0), 0);
export function fmtTempo(seg) {
  seg = Math.max(0, Math.floor(seg || 0));
  const h = Math.floor(seg / 3600), m = Math.floor(seg % 3600 / 60), s = seg % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}
export const fmtHoras = (min) => (min / 60).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + 'h';
export function agrupar(lista, chave) {
  const m = new Map();
  for (const x of lista) { const k = chave(x); if (k == null) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return m;
}
export const unicos = (lista) => [...new Map(lista.map((x) => [x.id, x])).values()]; // nunca somar o mesmo registro duas vezes

export function tempoPor(atividades, chave) {
  const total = soma(unicos(atividades), (a) => a.duracao_seg);
  return [...agrupar(unicos(atividades), chave)].map(([k, l]) => ({ chave: k, seg: soma(l, (a) => a.duracao_seg), n: l.length, pct: pct(soma(l, (a) => a.duracao_seg), total) }))
    .sort((a, b) => b.seg - a.seg);
}
export function desempenho(questoes) {
  const resp = unicos(questoes).filter((q) => q.resultado === 'acerto' || q.resultado === 'erro');
  const acertos = resp.filter((q) => q.resultado === 'acerto').length, erros = resp.length - acertos;
  return { respondidas: resp.length, acertos, erros, pctAcerto: pct(acertos, resp.length), pctErro: pct(erros, resp.length) };
}
// Conclusão de uma lista de itens do plano. Matéria repetida na semana conta uma única vez
// e só é "concluída" quando todas as suas atividades planejadas no recorte foram marcadas.
export function conclusao(itens) {
  const materias = [...agrupar(itens.filter((i) => i.materia_id), (i) => i.materia_id)];
  const feitas = materias.filter(([, l]) => l.every((i) => i.concluido)).length;
  const plan = soma(itens, (i) => i.duracao_min), conc = soma(itens.filter((i) => i.concluido), (i) => i.duracao_min);
  return {
    materiasPlanejadas: materias.length, materiasConcluidas: feitas, materiasPendentes: materias.length - feitas,
    pctMaterias: pct(feitas, materias.length),
    atividades: itens.length, atividadesConcluidas: itens.filter((i) => i.concluido).length,
    minPlanejados: plan, minConcluidos: conc, pctHoras: pct(conc, plan),
  };
}
export function tempoDecorrido(sessao, agora = Date.now()) {
  if (!sessao) return 0;
  const fim = sessao.status === 'pausado' ? Date.parse(sessao.pausado_em) : sessao.encerrado_em ? Date.parse(sessao.encerrado_em) : agora;
  return Math.max(0, Math.floor((fim - Date.parse(sessao.iniciado_em) - Number(sessao.pausado_ms || 0)) / 1000));
}
export const porSemana = (lista, campo = 'data') => agrupar(lista, (x) => inicioSemana(x[campo]));
export const porMes = (lista, campo = 'data') => agrupar(lista, (x) => mesDe(x[campo]));
