import { h, card, opcoes, campo, formulario, confirmarGravacao, barra, subabas, vazio, toast } from '../ui/dom.js';
import { barras, linhas, tabela } from '../ui/graficos.js';
import * as C from '../ui/comum.js';
import * as D from '../domain/datas.js';
import { conclusao, porSemana, fmtPct, fmtHoras, fmtTempo, soma, pct, agrupar, tempoPor } from '../domain/calc.js';
import { gerarSemana, ehDomingo } from '../domain/planner.js';
import { TIPOS, DISCIPLINAS } from '../domain/curriculo.js';
import { EVIDENCIAS, FONTES } from '../domain/pesquisa.js';

const est = { aba: 'semana', semana: null, mes: null, ano: 2027, filtro: '', busca: '' };
const dataInicial = () => D.hoje() < '2027-01-01' ? '2027-01-01' : D.hoje();

export const itensPlano = (db) => db.vivos('planejamentos').sort((a, b) => a.data.localeCompare(b.data) || a.ordem - b.ordem);
const rotuloItem = (db, p) => p.tipo === 'estudo' ? C.nome(db, 'disciplinas', p.disciplina_id) : TIPOS[p.tipo];

// Conteúdo de um relatório de período (usado na tela e no relatório congelado)
export function resumoPeriodo(db, de, ate) {
  const itens = itensPlano(db).filter((p) => p.data >= de && p.data <= ate);
  const ativ = db.vivos('atividades').filter((a) => a.data >= de && a.data <= ate);
  const c = conclusao(itens), segExec = soma(ativ, (a) => a.duracao_seg);
  const porDisc = tempoPor(ativ, (a) => a.disciplina_id).map((x) => ({ nome: C.nome(db, 'disciplinas', x.chave), seg: x.seg, pct: x.pct }));
  const estudo = itens.filter((p) => p.materia_id);
  const materias = [...agrupar(estudo, (p) => p.materia_id)];
  const semanas = [...porSemana(itens)].sort().map(([s, l]) => ({ semana: s, ...conclusao(l), segExec: soma(ativ.filter((a) => D.inicioSemana(a.data) === s), (a) => a.duracao_seg) }));
  const pri = [...porSemana(itens)].sort().map(([s, l]) => {
    const pt = l.filter((p) => C.nome(db, 'disciplinas', p.disciplina_id) === 'Português'), rl = l.filter((p) => C.nome(db, 'disciplinas', p.disciplina_id).startsWith('Raciocínio'));
    const dias = (x) => new Set(x.map((p) => p.data)).size;
    return { semana: s, ptPlan: dias(pt), ptFeito: dias(pt.filter((p) => p.concluido)), rlPlan: dias(rl), rlFeito: dias(rl.filter((p) => p.concluido)) };
  });
  return { ...c, segExec, pctExecucao: pct(segExec, c.minPlanejados * 60), porDisc, semanas, prioridades: pri,
    concluidas: materias.filter(([, l]) => l.every((p) => p.concluido)).map(([id]) => C.nome(db, 'materias', id)),
    pendentes: materias.filter(([, l]) => !l.every((p) => p.concluido)).map(([id]) => C.nome(db, 'materias', id)),
    previstoPorDisc: [...agrupar(estudo, (p) => p.disciplina_id)].map(([id, l]) => ({ nome: C.nome(db, 'disciplinas', id), plan: soma(l, (p) => p.duracao_min) * 60,
      exec: soma(ativ.filter((a) => a.disciplina_id === id), (a) => a.duracao_seg) })) };
}

export function relatorioPeriodo(r) {
  if (!r.atividades && !r.segExec) return vazio('Não há planejamento nem estudo registrado neste período.');
  return h('div.pilha', {},
    h('div.kpis', {}, card('Horas planejadas', fmtHoras(r.minPlanejados)), card('Horas concluídas (checklist)', fmtHoras(r.minConcluidos), fmtPct(r.pctHoras) + ' do planejado'),
      card('Tempo registrado', fmtTempo(r.segExec), fmtPct(r.pctExecucao) + ' das horas planejadas'), card('Matérias', `${r.materiasConcluidas}/${r.materiasPlanejadas}`, fmtPct(r.pctMaterias) + ' de conclusão')),
    h('div.grade2', {},
      h('div.card', {}, h('h3', {}, 'Disciplinas mais estudadas'), barras(r.porDisc.slice(0, 6).map((d) => ({ rotulo: d.nome, valor: d.seg, texto: `${fmtTempo(d.seg)} · ${fmtPct(d.pct)}` })))),
      h('div.card', {}, h('h3', {}, 'Disciplinas menos estudadas'), barras(r.previstoPorDisc.slice().sort((a, b) => a.exec - b.exec).slice(0, 6).map((d) => ({ rotulo: d.nome, valor: d.exec || 0.001, texto: fmtTempo(d.exec) }))))),
    h('div.card', {}, h('h3', {}, 'Planejado × executado por disciplina'), tabela(['Disciplina', 'Planejado', 'Registrado', 'Execução'],
      r.previstoPorDisc.map((d) => [d.nome, fmtTempo(d.plan), fmtTempo(d.exec), fmtPct(pct(d.exec, d.plan))]))),
    h('div.card', {}, h('h3', {}, 'Evolução semanal'), linhas(r.semanas.map((s) => D.brCurto(s.semana)), [
      { nome: 'Planejado (h)', valores: r.semanas.map((s) => s.minPlanejados / 60) }, { nome: 'Concluído (h)', valores: r.semanas.map((s) => s.minConcluidos / 60) },
      { nome: 'Registrado (h)', valores: r.semanas.map((s) => s.segExec / 3600) }])),
    h('div.card', {}, h('h3', {}, 'Cumprimento das prioridades (dias na semana)'), tabela(['Semana', 'Português planejado', 'Português feito (meta 4)', 'RLM planejado', 'RLM feito (meta 2)'],
      r.prioridades.map((p) => [D.br(p.semana), p.ptPlan, `${p.ptFeito}${p.ptFeito >= 4 ? ' ✓' : ''}`, p.rlPlan, `${p.rlFeito}${p.rlFeito >= 2 ? ' ✓' : ''}`]))),
    h('div.grade2', {},
      h('div.card', {}, h('h3', {}, `Matérias concluídas (${r.concluidas.length})`), h('ul', {}, r.concluidas.map((m) => h('li', {}, m)))),
      h('div.card', {}, h('h3', {}, `Matérias pendentes (${r.pendentes.length})`), h('ul', {}, r.pendentes.map((m) => h('li', {}, m))))));
}

function formItem(db, item, data) {
  const s = C.seletores(db, { disciplina_id: item?.disciplina_id, materia_id: item?.materia_id, aoMudar: () => assuntos() });
  const ass = h('select', { name: 'assunto_id' });
  const assuntos = () => { ass.replaceChildren(...opcoes(C.assuntosDe(db, s.m.value), 'nome', '(matéria inteira)').filter(Boolean)); ass.value = item?.assunto_id || ''; };
  s.m.addEventListener('change', assuntos); assuntos();
  const tipo = h('select', { name: 'tipo', value: item?.tipo || (ehDomingo(data) ? 'simulado' : 'estudo') }, opcoes(Object.entries(TIPOS), '1'));
  const dt = h('input', { type: 'date', name: 'data', required: true, value: item?.data || data });
  const estudo = h('div.pilha', {}, s.campos, campo('Assunto', ass), campo('Área do concurso', h('select', { name: 'area_id', value: item?.area_id || '' }, opcoes(C.areas(db), 'nome', '—'))));
  const ajustar = () => {
    const dom = dt.value && ehDomingo(dt.value);
    for (const o of tipo.options) o.disabled = dom && o.value === 'estudo';
    if (dom && tipo.value === 'estudo') tipo.value = 'simulado';
    estudo.hidden = tipo.value !== 'estudo'; s.d.required = tipo.value === 'estudo';
  };
  dt.addEventListener('change', ajustar); tipo.addEventListener('change', ajustar); ajustar();
  formulario(item ? 'Editar atividade do plano' : 'Adicionar atividade ao plano', [
    campo('Data', dt), campo('Horário ou período', h('input', { name: 'horario', value: item?.horario || '', placeholder: 'ex.: 19h–20h, manhã' })),
    campo('Tipo', tipo), estudo,
    campo('Duração (minutos)', h('input', { type: 'number', name: 'duracao_min', min: 5, max: 1440, required: true, value: item?.duracao_min || 60 })),
    campo('Observações', h('textarea', { name: 'observacoes', rows: 2 }, item?.observacoes || '')),
  ], (v) => {
    const e = v.tipo === 'estudo';
    const dados = { data: v.data, horario: v.horario || null, tipo: v.tipo, duracao_min: Number(v.duracao_min), observacoes: v.observacoes || null,
      disciplina_id: e ? v.disciplina_id : null, materia_id: e ? v.materia_id || null : null, assunto_id: e ? v.assunto_id || null : null, area_id: e ? v.area_id || null : null };
    if (item) db.alterar('planejamentos', item.id, dados);
    else db.inserir('planejamentos', { ...dados, concluido: false, ordem: itensPlano(db).filter((p) => p.data === v.data).length });
    confirmarGravacao(db);
  });
}

function mover(db, item, sentido) {
  const dia = itensPlano(db).filter((p) => p.data === item.data);
  const i = dia.findIndex((p) => p.id === item.id), j = i + sentido;
  if (j < 0 || j >= dia.length) return;
  [dia[i], dia[j]] = [dia[j], dia[i]];
  dia.forEach((p, n) => { if (p.ordem !== n) db.alterar('planejamentos', p.id, { ordem: n }); });
  confirmarGravacao(db, 'Ordem salva.');
}
const marcar = (db, p, v) => { db.alterar('planejamentos', p.id, { concluido: v, concluido_em: v ? new Date().toISOString() : null }); confirmarGravacao(db); };

async function gerar(db) {
  const inicio = est.semana;
  if (itensPlano(db).some((p) => D.inicioSemana(p.data) === inicio)) return toast('Esta semana já tem atividades. Exclua-as antes de gerar novamente.', 'aviso');
  const itens = gerarSemana(inicio, { disciplinas: C.disciplinas(db), materias: db.vivos('materias'), areasDe: (id) => C.areasDe(db, id), planejamentos: itensPlano(db) }).filter((p) => p.data >= '2027-01-01');
  // ids determinísticos evitam semana duplicada se dois aparelhos gerarem ao mesmo tempo
  const { idDe } = await import('../data/sync.js');
  for (const p of itens) {
    const id = await idDe(`${db.uid}|plano|${p.data}|${p.ordem}`);
    const dados = { horario: p.horario, tipo: p.tipo, data: p.data, disciplina_id: p.disciplina_id ?? null, materia_id: p.materia_id ?? null, assunto_id: null,
      area_id: p.area_id ?? null, duracao_min: p.duracao_min, ordem: p.ordem, concluido: false, concluido_em: null, observacoes: null };
    db.salvar('planejamentos', id, dados);
  }
  confirmarGravacao(db, 'Semana gerada e salva.');
}
function trazerPendentes(db) {
  const anterior = D.somaDias(est.semana, -7);
  const pend = itensPlano(db).filter((p) => D.inicioSemana(p.data) === anterior && !p.concluido && p.tipo === 'estudo');
  const ja = itensPlano(db).filter((p) => D.inicioSemana(p.data) === est.semana);
  let n = 0;
  for (const p of pend) {
    const obs = `Pendente de ${D.br(p.data)}`;
    if (ja.some((x) => x.materia_id === p.materia_id && x.observacoes === obs)) continue;
    const data = D.somaDias(p.data, 7);
    db.inserir('planejamentos', { data, horario: p.horario, tipo: 'estudo', disciplina_id: p.disciplina_id, materia_id: p.materia_id, assunto_id: p.assunto_id,
      area_id: p.area_id, duracao_min: p.duracao_min, observacoes: obs, concluido: false, ordem: 50 + n++ });
  }
  if (!n) return toast('Não há pendências da semana anterior para trazer.', 'aviso');
  confirmarGravacao(db, `${n} pendência(s) transferida(s) como atividades extras.`);
}

function progresso(db, itens) {
  const geral = conclusao(itens);
  return h('div.card', {}, h('h3', {}, 'Progresso da semana'),
    h('p', {}, `Geral: ${fmtPct(geral.pctMaterias)} das matérias (${geral.materiasConcluidas} concluídas, ${geral.materiasPendentes} pendentes) · ${geral.atividadesConcluidas}/${geral.atividades} atividades`), barra(geral.pctMaterias),
    [...agrupar(itens.filter((p) => p.disciplina_id), (p) => p.disciplina_id)].map(([id, l]) => {
      const c = conclusao(l);
      return h('details', {}, h('summary', {}, h('span', {}, C.nome(db, 'disciplinas', id)), h('span', {}, `${c.materiasConcluidas}/${c.materiasPlanejadas} · ${fmtPct(c.pctMaterias)}`), barra(c.pctMaterias, C.corDe(db, id))),
        h('ul', {}, [...agrupar(l.filter((p) => p.materia_id), (p) => p.materia_id)].map(([m, x]) => {
          const feitas = x.filter((p) => p.concluido).length;
          return h('li', {}, `${C.nome(db, 'materias', m)}: ${feitas}/${x.length} atividades · ${fmtPct(pct(feitas, x.length))}`);
        })));
    }));
}

function conteudoProgramatico(db) {
  const total = db.vivos('materias').filter((m) => db.um('disciplinas', m.disciplina_id) && !db.um('disciplinas', m.disciplina_id).excluido_em);
  const ok = total.filter((m) => m.concluida_em).length;
  return h('div.card', {}, h('h3', {}, 'Conteúdo programático (conclusão definitiva)'),
    h('p.ajuda', {}, 'Marque aqui quando dominar o assunto. É independente de concluir uma atividade da semana; matérias marcadas saem da rotação das próximas semanas.'),
    h('p', {}, `${ok} de ${total.length} matérias · ${fmtPct(pct(ok, total.length))}`), barra(pct(ok, total.length)),
    C.disciplinas(db).map((d) => {
      const ms = C.materiasDe(db, d.id), f = ms.filter((m) => m.concluida_em).length;
      return h('details', { 'data-chave': `prog-${d.id}` }, h('summary', {}, h('span', {}, d.nome), h('span', {}, `${f}/${ms.length} · ${fmtPct(pct(f, ms.length))}`), barra(pct(f, ms.length), d.cor)),
        h('ul.lista-check', {}, ms.map((m) => {
          const subs = C.assuntosDe(db, m.id);
          return h('li', {}, h('label.check', {}, h('input', { type: 'checkbox', checked: !!m.concluida_em, onchange: (e) => { db.alterar('materias', m.id, { concluida_em: e.target.checked ? new Date().toISOString() : null }); confirmarGravacao(db); } }), m.nome),
            subs.length ? h('ul', {}, subs.map((a) => h('li', {}, h('label.check', {}, h('input', { type: 'checkbox', checked: !!a.concluido_em, onchange: (e) => { db.alterar('assuntos', a.id, { concluido_em: e.target.checked ? new Date().toISOString() : null }); confirmarGravacao(db); } }), a.nome)))) : null);
        })));
    }));
}

function telaSemana(db, redesenhar) {
  const ini = est.semana, fim = D.somaDias(ini, 6);
  const todos = itensPlano(db).filter((p) => p.data >= ini && p.data <= fim);
  const q = est.busca.toLowerCase();
  const itens = todos.filter((p) => (!est.filtro || (est.filtro === 'pendentes' ? !p.concluido : p.concluido))
    && (!q || `${rotuloItem(db, p)} ${C.nome(db, 'materias', p.materia_id)} ${p.observacoes || ''}`.toLowerCase().includes(q)));
  const ant = conclusao(itensPlano(db).filter((p) => D.inicioSemana(p.data) === D.somaDias(ini, -7))), atual = conclusao(todos);
  const linha = (p) => h('tr', { class: p.concluido ? 'feito' : null },
    h('td', { 'data-th': 'Feito' }, h('input', { type: 'checkbox', 'aria-label': 'Concluída', checked: p.concluido, onchange: (e) => marcar(db, p, e.target.checked) })),
    h('td', { 'data-th': 'Horário' }, p.horario || '—'),
    h('td', { 'data-th': 'Disciplina' }, h('b.ponto', { style: `background:${p.disciplina_id ? C.corDe(db, p.disciplina_id) : '#94a3b8'}` }), rotuloItem(db, p)),
    h('td', { 'data-th': 'Matéria/assunto' }, p.materia_id ? C.nome(db, 'materias', p.materia_id) + (p.assunto_id ? ` — ${C.nome(db, 'assuntos', p.assunto_id)}` : '') : '—'),
    h('td', { 'data-th': 'Área' }, p.area_id ? C.nome(db, 'areas', p.area_id) : '—'),
    h('td', { 'data-th': 'Duração' }, fmtHoras(p.duracao_min)),
    h('td', { 'data-th': 'Status' }, h(`span.selo.${p.concluido ? 'ok' : 'pend'}`, {}, p.concluido ? 'Concluída' : 'Pendente'), db.pendente(p.id) ? h('span.selo.aviso', {}, 'não enviada') : null),
    h('td', { 'data-th': 'Observações' }, p.observacoes || ''),
    h('td.botoes', {},
      h('button.icone', { title: 'Subir', onclick: () => mover(db, p, -1) }, '↑'), h('button.icone', { title: 'Descer', onclick: () => mover(db, p, 1) }, '↓'),
      h('button.icone', { title: 'Editar', onclick: () => formItem(db, p) }, '✎'),
      h('button.icone', { title: 'Duplicar', onclick: () => { const { id, versao, criado_em, atualizado_em, user_id, excluido_em, concluido, concluido_em, ...c } = p; db.inserir('planejamentos', { ...c, concluido: false, ordem: p.ordem + 1 }); confirmarGravacao(db, 'Atividade duplicada.'); } }, '⧉'),
      h('button.icone', { title: 'Excluir', onclick: () => C.excluirComConfirmacao(db, 'planejamentos', p.id, 'Excluir esta atividade do plano?') }, '🗑')));
  const colunas = ['', 'Horário', 'Disciplina', 'Matéria/assunto', 'Área', 'Duração', 'Status', 'Observações', 'Ações'];
  return h('div.pilha', {},
    h('div.barra-acoes', {},
      h('button', { onclick: () => { est.semana = D.somaDias(ini, -7); redesenhar(); } }, '← Anterior'),
      h('strong', {}, `${D.br(ini)} a ${D.br(fim)}`),
      h('button', { onclick: () => { est.semana = D.somaDias(ini, 7); redesenhar(); } }, 'Próxima →'),
      h('input', { type: 'date', 'aria-label': 'Ir para data', value: ini, onchange: (e) => { if (e.target.value) { est.semana = D.inicioSemana(e.target.value); redesenhar(); } } }),
      h('select', { 'aria-label': 'Status', value: est.filtro, onchange: (e) => { est.filtro = e.target.value; redesenhar(); } }, opcoes([['pendentes', 'Somente pendentes'], ['feitas', 'Somente concluídas']], '1', 'Todas')),
      h('input', { type: 'search', placeholder: 'Pesquisar…', 'data-foco': 'busca-plano', value: est.busca, oninput: (e) => { est.busca = e.target.value; redesenhar(); } }),
      h('span.espaco'),
      h('button.primario', { onclick: () => gerar(db) }, 'Gerar semana sugerida'),
      h('button', { onclick: () => trazerPendentes(db) }, 'Trazer pendentes'),
      h('button', { onclick: () => formItem(db, null, ini) }, '+ Atividade')),
    h('div.kpis', {}, card('Planejado', fmtHoras(atual.minPlanejados), 'disponibilidade: 30h'), card('Concluído', fmtHoras(atual.minConcluidos), fmtPct(atual.pctHoras)),
      card('Pendentes', String(atual.atividades - atual.atividadesConcluidas), 'atividades'),
      card('Contra a semana anterior', ant.atividades ? `${atual.pctHoras >= ant.pctHoras ? '▲' : '▼'} ${fmtPct(Math.round(Math.abs(atual.pctHoras - ant.pctHoras) * 10) / 10)}` : '—', ant.atividades ? `anterior: ${fmtPct(ant.pctHoras)}` : 'sem dados anteriores')),
    atual.minPlanejados > 1800 ? h('p.alerta', {}, 'A semana ultrapassa as 30 horas disponíveis.') : null,
    !todos.length ? vazio('Nenhuma atividade nesta semana. Use “Gerar semana sugerida” ou “+ Atividade”.') :
      D.DIAS.map((nomeDia, i) => {
        const data = D.somaDias(ini, i), doDia = itens.filter((p) => p.data === data);
        const limite = [180, 180, 180, 360, 180, 360, 360][i], min = soma(todos.filter((p) => p.data === data), (p) => p.duracao_min);
        return h('section.card', {}, h('h3', {}, `${nomeDia} · ${D.brCurto(data)} `, h(`span.selo.${min > limite ? 'aviso' : 'pend'}`, {}, `${fmtHoras(min)} de ${fmtHoras(limite)}`)),
          doDia.length ? h('div.rolagem', {}, h('table.responsiva', {}, h('thead', {}, h('tr', {}, colunas.map((c) => h('th', {}, c)))), h('tbody', {}, doDia.map(linha)))) : h('p.ajuda', {}, 'Nada para mostrar.'));
      }),
    progresso(db, todos), conteudoProgramatico(db),
    h('div.card', {}, h('h3', {}, 'Comparativo entre semanas'), (() => {
      const s = [...porSemana(itensPlano(db).filter((p) => p.data <= fim))].sort().slice(-12);
      return linhas(s.map(([d]) => D.brCurto(d)), [{ nome: '% das horas concluídas', valores: s.map(([, l]) => conclusao(l).pctHoras) }], { max: 100, sufixo: '%' });
    })()));
}

function telaPesquisa(db) {
  return h('div.pilha', {},
    h('p.alerta', {}, 'Leia como orientação, não como estatística própria: os números abaixo vêm de levantamentos de terceiros, com métodos e períodos diferentes. Não houve contagem questão a questão das provas.'),
    h('div.card', {}, h('h3', {}, 'Evidências por disciplina'), tabela(['Disciplina', 'Tipo de evidência', 'O que se sabe', 'Fontes'],
      EVIDENCIAS.map((e) => [e.disciplina, e.tipo, e.texto, h('span', {}, e.fontes.map((n) => h('a', { href: FONTES[n].url, target: '_blank', rel: 'noopener' }, `[${n + 1}] `)))]))),
    h('div.card', {}, h('h3', {}, 'Fontes'), h('ol', {}, FONTES.map((f) => h('li', {}, h('a', { href: f.url, target: '_blank', rel: 'noopener' }, f.titulo))))),
    h('div.card', {}, h('h3', {}, 'Matérias sugeridas'), DISCIPLINAS.map((d) => h('details', {}, h('summary', {}, h('span', {}, d.nome)), h('ol', {}, d.materias.map((m) => h('li', {}, m)))))));
}

export function desenharPlano(db, redesenhar) {
  est.semana ||= D.inicioSemana(dataInicial()); est.mes ||= D.mesDe(dataInicial());
  if (!C.disciplinas(db).length) {
    return vazio('Seu cadastro está vazio. Instale as disciplinas e matérias sugeridas pela pesquisa (tudo poderá ser editado) ou cadastre as suas na aba Registro de Estudos.',
      h('div.acoes', {}, h('button.primario', { onclick: () => C.instalarPlanoSugerido(db) }, 'Instalar plano sugerido')));
  }
  let corpo;
  if (est.aba === 'semana') corpo = telaSemana(db, redesenhar);
  else if (est.aba === 'mes') corpo = h('div.pilha', {}, h('div.barra-acoes', {}, h('button', { onclick: () => { est.mes = D.somaMes(est.mes, -1); redesenhar(); } }, '←'),
    h('strong', {}, D.nomeMes(est.mes)), h('button', { onclick: () => { est.mes = D.somaMes(est.mes, 1); redesenhar(); } }, '→'),
    D.fimMes(est.mes) < D.hoje() ? h('span.selo.ok', {}, 'mês encerrado') : h('span.selo.pend', {}, 'em andamento')), relatorioPeriodo(resumoPeriodo(db, `${est.mes}-01`, D.fimMes(est.mes))));
  else if (est.aba === 'ano') corpo = h('div.pilha', {}, h('h3', {}, `Consolidado de ${est.ano}`), relatorioPeriodo(resumoPeriodo(db, `${est.ano}-01-01`, `${est.ano}-12-31`)),
    h('div.card', {}, h('h3', {}, 'Relatórios gerados no encerramento'), tabela(['Período', 'Planejado', 'Concluído', 'Tempo registrado'],
      db.vivos('relatorios').sort((a, b) => a.periodo.localeCompare(b.periodo)).map((r) => [r.periodo.length === 7 ? D.nomeMes(r.periodo) : r.periodo, fmtHoras(r.dados.minPlanejados), `${fmtHoras(r.dados.minConcluidos)} (${fmtPct(r.dados.pctHoras)})`, fmtTempo(r.dados.segExec)]), 'Nenhum mês encerrado com dados ainda.')));
  else corpo = telaPesquisa(db);
  return h('div.pilha', {}, subabas([['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano'], ['pesquisa', 'Base da pesquisa']], est.aba, (a) => { est.aba = a; redesenhar(); }), corpo);
}

// Gera (uma vez) o relatório de cada mês/ano já encerrado que tenha dados.
export async function fecharPeriodos(db) {
  const { idDe } = await import('../data/sync.js');
  const datas = [...itensPlano(db).map((p) => p.data), ...db.vivos('atividades').map((a) => a.data)];
  const periodos = new Set(datas.map(D.mesDe).filter((m) => D.fimMes(m) < D.hoje()));
  for (const a of new Set(datas.map((d) => d.slice(0, 4)))) if (`${a}-12-31` < D.hoje()) periodos.add(a);
  for (const p of periodos) {
    if (db.vivos('relatorios').some((r) => r.periodo === p)) continue;
    const [de, ate] = p.length === 7 ? [`${p}-01`, D.fimMes(p)] : [`${p}-01-01`, `${p}-12-31`];
    db.inserir('relatorios', { id: await idDe(`${db.uid}|rel|${p}`), periodo: p, dados: resumoPeriodo(db, de, ate) });
  }
}
