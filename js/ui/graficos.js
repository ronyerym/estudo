import { h, vazio } from './dom.js';
const CORES = ['#3b6fd4', '#0f766e', '#c2410c', '#7c3aed', '#be185d', '#a16207', '#155e75', '#4d7c0f', '#9f1239', '#475569'];
export const cor = (i) => CORES[i % CORES.length];

// Barras horizontais: [{rotulo, valor, texto, cor}]
export function barras(itens, { max } = {}) {
  if (!itens.length) return vazio('Sem dados para este gráfico.');
  const m = max || Math.max(...itens.map((i) => i.valor), 1);
  return h('div.barras', {}, itens.map((i, n) => h('div.linha-barra', { title: `${i.rotulo}: ${i.texto}` },
    h('span.nome', {}, i.rotulo), h('div.barra', {}, h('i', { style: `width:${(i.valor / m) * 100}%;background:${i.cor || cor(n)}` })), h('span.num', {}, i.texto))));
}
export function rosca(itens, centro) {
  const total = itens.reduce((t, i) => t + i.valor, 0);
  if (!total) return vazio('Sem dados para este gráfico.');
  let ac = 0;
  const arcos = itens.map((i, n) => {
    const p = (i.valor / total) * 100;
    const c = h('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', stroke: i.cor || cor(n), 'stroke-width': 6, 'stroke-dasharray': `${p} ${100 - p}`, 'stroke-dashoffset': 25 - ac },
      h('title', {}, `${i.rotulo}: ${i.texto}`));
    ac += p; return c;
  });
  return h('div.rosca', {}, h('svg', { viewBox: '0 0 42 42', role: 'img' }, arcos, h('text', { x: 21, y: 22.5, 'text-anchor': 'middle', 'font-size': 4 }, centro || '')),
    h('ul.legenda', {}, itens.map((i, n) => h('li', {}, h('b', { style: `background:${i.cor || cor(n)}` }), `${i.rotulo} — ${i.texto}`))));
}
// Linhas: rotulos no eixo x; series [{nome, valores (null = sem dado), cor}]
export function linhas(rotulos, series, { max, sufixo = '' } = {}) {
  if (!rotulos.length || series.every((s) => s.valores.every((v) => v == null))) return vazio('Sem dados para este gráfico.');
  const W = 600, A = 220, E = 40, B = 24, T = 12;
  const m = max || Math.max(...series.flatMap((s) => s.valores.map((v) => v || 0)), 1);
  const x = (i) => rotulos.length === 1 ? (W + E) / 2 : E + (i * (W - E - 12)) / (rotulos.length - 1);
  const y = (v) => A - B - (v / m) * (A - B - T);
  const fmt = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const passo = Math.ceil(rotulos.length / 8);
  return h('div.grafico', {}, h('svg', { viewBox: `0 0 ${W} ${A}`, role: 'img' },
    [0, .5, 1].map((f) => [h('line', { x1: E, x2: W - 8, y1: y(m * f), y2: y(m * f), class: 'grade' }),
      h('text', { x: E - 6, y: y(m * f) + 4, 'text-anchor': 'end', class: 'eixo' }, fmt(m * f) + sufixo)]),
    rotulos.map((r, i) => i % passo ? null : h('text', { x: x(i), y: A - 6, 'text-anchor': 'middle', class: 'eixo' }, r)),
    series.map((s, n) => {
      const c = s.cor || cor(n), pts = s.valores.map((v, i) => v == null ? null : [x(i), y(v), v, i]).filter(Boolean);
      return [h('polyline', { points: pts.map((p) => `${p[0]},${p[1]}`).join(' '), fill: 'none', stroke: c, 'stroke-width': 2 }),
        pts.map((p) => h('circle', { cx: p[0], cy: p[1], r: 3.5, fill: c }, h('title', {}, `${rotulos[p[3]]} · ${s.nome}: ${fmt(p[2])}${sufixo}`)))];
    })),
    h('ul.legenda.linha', {}, series.map((s, n) => h('li', {}, h('b', { style: `background:${s.cor || cor(n)}` }), s.nome))));
}
export function tabela(colunas, linhasT, vazioTxt = 'Nenhum registro.') {
  if (!linhasT.length) return vazio(vazioTxt);
  return h('div.rolagem', {}, h('table', {}, h('thead', {}, h('tr', {}, colunas.map((c) => h('th', {}, c)))),
    h('tbody', {}, linhasT.map((l) => h('tr', {}, l.map((v, i) => h('td', { 'data-th': colunas[i] }, v)))))));
}
