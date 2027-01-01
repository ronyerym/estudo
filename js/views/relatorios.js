import { h, card, opcoes, campo, vazio } from '../ui/dom.js';
import { barras, linhas, rosca, tabela } from '../ui/graficos.js';
import * as C from '../ui/comum.js';
import * as D from '../domain/datas.js';
import { fmtTempo, fmtPct, fmtHoras, soma, tempoPor, desempenho, conclusao, porSemana, porMes, agrupar, pct } from '../domain/calc.js';
import { filtrar, porDisciplina, alertas, questoesPorHora, cumprimento, MIN_ANALISE } from '../domain/analise.js';

let f = {};
export function desenharRelatorios(db, redesenhar) {
  const areasDe = (id) => C.areasDe(db, id);
  const dados = filtrar(f, { atividades: db.vivos('atividades'), planejamentos: db.vivos('planejamentos'), questoes: db.vivos('questoes'), areasDe });
  const { atividades: at, planejamentos: pl, questoes: qs } = dados;
  const nd = (id) => C.nome(db, 'disciplinas', id), nm = (id) => C.nome(db, 'materias', id);
  const liga = (k) => ({ value: f[k] || '', 'data-foco': `r-${k}`, onchange: (e) => { f[k] = e.target.value; if (k === 'disciplina') f.materia = ''; redesenhar(); } });
  const filtros = h('div.card', {}, h('h3', {}, 'Filtros'), h('div.filtros', {},
    campo('Data inicial', h('input', { type: 'date', ...liga('de') })), campo('Data final', h('input', { type: 'date', ...liga('ate') })),
    campo('Mês', h('input', { type: 'month', ...liga('mes') })), campo('Semana (qualquer dia)', h('input', { type: 'date', ...liga('semana') })),
    campo('Disciplina', h('select', liga('disciplina'), opcoes(C.disciplinas(db), 'nome', 'Todas'))),
    campo('Matéria', h('select', liga('materia'), opcoes(f.disciplina ? C.materiasDe(db, f.disciplina) : db.vivos('materias'), 'nome', 'Todas'))),
    campo('Área do concurso', h('select', liga('area'), opcoes(C.areas(db), 'nome', 'Todas'))),
    campo('Banca', h('select', liga('banca'), opcoes(C.bancas(db), 'nome', 'Todas'))),
    campo('Modalidade', h('select', liga('modalidade'), opcoes([['manual', 'Manual'], ['cronometro', 'Cronômetro']], '1', 'Todas'))),
    campo('Status do planejamento', h('select', liga('status'), opcoes([['concluido', 'Concluído'], ['pendente', 'Pendente']], '1', 'Todos'))),
    campo('Resultado das questões', h('select', liga('resultado'), opcoes([['acerto', 'Acertos'], ['erro', 'Erros']], '1', 'Todos'))),
    h('button', { onclick: () => { f = {}; redesenhar(); } }, 'Limpar filtros')),
    h('p.ajuda', {}, 'Banca e resultado se aplicam a questões; modalidade, a atividades; status, ao planejamento. Os demais filtros se aplicam a tudo.'));
  if (!at.length && !pl.length && !qs.length) return h('div.pilha', {}, filtros, vazio('Nenhum dado corresponde a esta combinação de filtros.'));

  const seg = soma(at, (a) => a.duracao_seg), c = conclusao(pl), d = desempenho(qs);
  const sem = [...new Set([...at.map((a) => D.inicioSemana(a.data)), ...pl.map((p) => D.inicioSemana(p.data))])].sort().slice(-16);
  const meses = [...new Set([...at.map((a) => D.mesDe(a.data)), ...qs.map((q) => D.mesDe(q.data_registro))])].sort();
  const segS = porSemana(at), plS = porSemana(pl), qS = porSemana(qs, 'data_registro'), segM = porMes(at), qM = porMes(qs, 'data_registro');
  const pd = porDisciplina(dados), al = alertas(pd.filter((x) => x.seg || x.respondidas));
  const resp = qs.filter((q) => q.resultado);
  const pm = [...agrupar(resp, (q) => q.materia_id)].map(([id, l]) => ({ id, ...desempenho(l), seg: soma(at.filter((a) => a.materia_id === id), (a) => a.duracao_seg) }));
  const area = C.areas(db).map((a) => {
    const dentro = (x) => x.disciplina_id && areasDe(x.disciplina_id).includes(a.id);
    return { nome: a.nome, seg: soma(at.filter(dentro), (x) => x.duracao_seg), plan: soma(pl.filter(dentro), (x) => x.duracao_min), ...desempenho(qs.filter(dentro)) };
  });
  const rank = (chave, nomear) => tempoPor(at, chave).map((x) => ({ rotulo: nomear(x.chave), valor: x.seg, texto: `${fmtTempo(x.seg)} · ${fmtPct(x.pct)}` }));
  const porDia = D.DIAS.map((n, i) => ({ rotulo: n, valor: soma(at.filter((a) => D.diaSemana(a.data) === i), (a) => a.duracao_seg) })).map((x) => ({ ...x, texto: fmtTempo(x.valor) }));
  const lista = (l, fmt, nada) => l.length ? h('ul', {}, l.map((x) => h('li', {}, fmt(x)))) : h('p.ajuda', {}, nada);
  const secao = (t, ...x) => h('div.card', {}, h('h3', {}, t), ...x);

  return h('div.pilha', {}, filtros,
    h('h2', {}, 'Indicadores gerais'),
    h('div.kpis', {}, card('Horas estudadas', fmtTempo(seg)), card('Horas planejadas', fmtHoras(c.minPlanejados)), card('Cumprimento do planejamento', c.minPlanejados ? fmtPct(c.pctHoras) : '—', `checklist · tempo registrado: ${c.minPlanejados ? fmtPct(cumprimento(seg, c.minPlanejados)) : '—'}`),
      card('Atividades', String(at.length)), card('Disciplinas estudadas', String(new Set(at.map((a) => a.disciplina_id)).size)), card('Matérias estudadas', String(new Set(at.map((a) => a.materia_id).filter(Boolean)).size)),
      card('Questões respondidas', String(d.respondidas)), card('Acertos', String(d.acertos)), card('Erros', String(d.erros)), card('Acerto geral', d.respondidas ? fmtPct(d.pctAcerto) : '—')),
    h('div.grade2', {},
      secao('Evolução semanal (horas)', linhas(sem.map(D.brCurto), [{ nome: 'Estudadas', valores: sem.map((s) => soma(segS.get(s) || [], (a) => a.duracao_seg) / 3600) }, { nome: 'Planejadas', valores: sem.map((s) => soma(plS.get(s) || [], (p) => p.duracao_min) / 60) }])),
      secao('Evolução mensal (horas)', linhas(meses.map((m) => `${m.slice(5)}/${m.slice(2, 4)}`), [{ nome: 'Estudadas', valores: meses.map((m) => soma(segM.get(m) || [], (a) => a.duracao_seg) / 3600) }]))),
    h('h2', {}, 'Tempo de estudo'),
    h('div.grade2', {},
      secao('Por disciplina (ranking)', barras(rank((a) => a.disciplina_id, nd))), secao('Distribuição percentual', rosca(rank((a) => a.disciplina_id, nd))),
      secao('Por matéria', barras(rank((a) => a.materia_id, nm).slice(0, 15))), secao('Por dia da semana', barras(porDia.filter((x) => x.valor))),
      secao('Por dia (últimos 14 com estudo)', barras([...agrupar(at, (a) => a.data)].sort().slice(-14).map(([k, l]) => ({ rotulo: D.br(k), valor: soma(l, (a) => a.duracao_seg), texto: fmtTempo(soma(l, (a) => a.duracao_seg)) })))),
      secao('Comparativo entre áreas', barras(area.map((a) => ({ rotulo: a.nome, valor: a.seg, texto: fmtTempo(a.seg) }))), h('p.ajuda', {}, 'Uma disciplina pode servir a várias áreas; por isso as áreas se sobrepõem e não somam 100%.'))),
    h('h2', {}, 'Questões'),
    h('div.grade2', {},
      secao('Desempenho por banca', barras(C.bancas(db).map((b) => ({ b, ...desempenho(qs.filter((q) => q.banca_id === b.id)) })).filter((x) => x.respondidas).map((x) => ({ rotulo: x.b.nome, valor: x.pctAcerto, texto: `${fmtPct(x.pctAcerto)} (n=${x.respondidas})` })), { max: 100 })),
      secao('Acertos e erros', rosca([{ rotulo: 'Acertos', valor: d.acertos, texto: String(d.acertos), cor: '#15803d' }, { rotulo: 'Erros', valor: d.erros, texto: String(d.erros), cor: '#b91c1c' }])),
      secao('Desempenho por disciplina', barras(pd.filter((x) => x.respondidas).sort((a, b) => b.pctAcerto - a.pctAcerto).map((x) => ({ rotulo: nd(x.id), valor: x.pctAcerto, texto: `${fmtPct(x.pctAcerto)} (n=${x.respondidas})`, cor: C.corDe(db, x.id) })), { max: 100 })),
      secao('Evolução percentual', linhas([...qS.keys()].sort().map(D.brCurto), [{ nome: '% de acerto', valores: [...qS.keys()].sort().map((k) => { const x = desempenho(qS.get(k)); return x.respondidas ? x.pctAcerto : null; }) }], { max: 100, sufixo: '%' })),
      secao(`Matérias críticas (acerto < 60%, n ≥ ${MIN_ANALISE})`, lista(pm.filter((x) => x.respondidas >= MIN_ANALISE && x.pctAcerto < 60), (x) => `${nm(x.id)} — ${fmtPct(x.pctAcerto)} (n=${x.respondidas})`, 'Nenhuma com amostra suficiente.')),
      secao(`Matérias consolidadas (acerto ≥ 80%, n ≥ ${MIN_ANALISE})`, lista(pm.filter((x) => x.respondidas >= MIN_ANALISE && x.pctAcerto >= 80), (x) => `${nm(x.id)} — ${fmtPct(x.pctAcerto)} (n=${x.respondidas})`, 'Nenhuma com amostra suficiente.'))),
    secao('Desempenho por matéria', tabela(['Matéria', 'Respondidas', '% acerto', '% erro', 'Tempo de estudo'], pm.map((x) => [nm(x.id), x.respondidas, fmtPct(x.pctAcerto), fmtPct(x.pctErro), fmtTempo(x.seg)]), 'Sem questões respondidas.')),
    secao('Assuntos recorrentes nas suas questões', tabela(['Assunto', 'Questões', '% de erro'], [...agrupar(qs.filter((q) => q.assunto), (q) => q.assunto.trim().toLowerCase())].sort((a, b) => b[1].length - a[1].length).slice(0, 15)
      .map(([, l]) => [l[0].assunto, l.length, desempenho(l).respondidas ? fmtPct(desempenho(l).pctErro) : '—']), 'Sem assuntos informados.')),
    secao('Comparação entre bancas por disciplina (% de acerto)', tabela(['Disciplina', ...C.bancas(db).map((b) => b.nome)], [...agrupar(resp, (q) => q.disciplina_id)].map(([id, l]) => [nd(id), ...C.bancas(db).map((b) => {
      const x = desempenho(l.filter((q) => q.banca_id === b.id)); return x.respondidas ? `${fmtPct(x.pctAcerto)} (${x.respondidas})` : '—';
    })]), 'Sem questões respondidas.')),
    h('h2', {}, 'Cruzamentos'),
    h('p.ajuda', {}, 'Associações nos seus registros não demonstram causa: mais horas e mais acertos podem ter outras explicações (dificuldade da matéria, banca, experiência anterior).'),
    secao('Tempo × questões × desempenho', tabela(['Disciplina', 'Horas', 'Questões', 'Questões por hora', '% acerto'], pd.filter((x) => x.seg || x.respondidas).sort((a, b) => b.seg - a.seg)
      .map((x) => [nd(x.id), fmtTempo(x.seg), x.respondidas, x.seg >= 1800 ? questoesPorHora(x) : '—', x.respondidas ? fmtPct(x.pctAcerto) : '—']))),
    h('div.grade2', {},
      secao('Muito tempo e baixo desempenho', lista(al.muitoTempoBaixo, (x) => `${nd(x.id)}: ${fmtTempo(x.seg)} (média ${fmtTempo(al.media)}) e ${fmtPct(x.pctAcerto)} de acerto`, `Nada identificado (exige n ≥ ${MIN_ANALISE} questões e acerto < 60%).`)),
      secao('Pouco estudadas com muito erro', lista(al.poucoTempoErro, (x) => `${nd(x.id)}: ${fmtTempo(x.seg)} e ${fmtPct(x.pctErro)} de erro`, `Nada identificado (exige n ≥ ${MIN_ANALISE} e erro ≥ 40%).`)),
      secao('Matérias que precisam de reforço', lista(pm.filter((x) => x.respondidas >= 5 && x.pctErro >= 40).sort((a, b) => b.pctErro - a.pctErro), (x) => `${nm(x.id)}: ${fmtPct(x.pctErro)} de erro em ${x.respondidas} questões`, 'Nada identificado (exige n ≥ 5 e erro ≥ 40%).')),
      secao('Equilíbrio entre Controle, TI e PRF', tabela(['Área', 'Planejado', 'Estudado', 'Execução', '% do tempo', '% acerto'], area.map((a) => [a.nome, fmtHoras(a.plan), fmtTempo(a.seg), a.plan ? fmtPct(cumprimento(a.seg, a.plan)) : '—', fmtPct(pct(a.seg, seg)), a.respondidas ? fmtPct(a.pctAcerto) : '—'])))),
    secao('Planejado × executado por disciplina', tabela(['Disciplina', 'Planejado', 'Executado', 'Execução'], pd.filter((x) => x.plan).map((x) => [nd(x.id), fmtTempo(x.plan), fmtTempo(x.seg), fmtPct(pct(x.seg, x.plan))]), 'Sem planejamento no recorte.')));
}
