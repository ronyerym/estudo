import { h, card, opcoes, campo, formulario, modal, confirmarGravacao, barra, subabas, vazio, toast, confirmar } from '../ui/dom.js';
import { barras, linhas, rosca, tabela } from '../ui/graficos.js';
import * as C from '../ui/comum.js';
import * as D from '../domain/datas.js';
import { fmtTempo, fmtPct, soma, tempoPor, agrupar, tempoDecorrido, porMes, pct } from '../domain/calc.js';

const est = { aba: 'atividades', mes: null, f: {}, ordem: 'data-desc' };
export const sessaoAtiva = (db) => db.vivos('sessoes_cronometro').find((s) => s.status === 'rodando' || s.status === 'pausado');
const atividades = (db) => db.vivos('atividades').sort((a, b) => b.data.localeCompare(a.data) || String(b.criado_em).localeCompare(String(a.criado_em)));

function formManual(db, a, data) {
  const s = C.seletores(db, { disciplina_id: a?.disciplina_id, materia_id: a?.materia_id });
  const d = a?.duracao_seg || 0;
  const num = (n, v, max) => campo(n === 'hh' ? 'Horas' : n === 'mm' ? 'Minutos' : 'Segundos', h('input', { type: 'number', name: n, min: 0, max, value: v, inputmode: 'numeric' }));
  return { campos: [...s.campos, campo('Data', h('input', { type: 'date', name: 'data', required: true, value: a?.data || data || D.hoje(), max: D.hoje() })),
    h('div.trio', {}, num('hh', Math.floor(d / 3600), 24), num('mm', Math.floor(d % 3600 / 60), 59), num('ss', d % 60, 59)),
    campo('Observações', h('textarea', { name: 'observacoes', rows: 2 }, a?.observacoes || ''))],
  salvar: (v) => {
    const seg = (+v.hh || 0) * 3600 + (+v.mm || 0) * 60 + (+v.ss || 0);
    if (!v.disciplina_id) return 'Selecione a disciplina.';
    if (seg <= 0 || seg > 86400) return 'Informe uma duração entre 1 segundo e 24 horas.';
    if (v.data > D.hoje()) return 'Não é possível registrar estudo em data futura.';
    const dados = { disciplina_id: v.disciplina_id, materia_id: v.materia_id || null, data: v.data, duracao_seg: seg, observacoes: v.observacoes || null };
    if (a) db.alterar('atividades', a.id, dados); else db.inserir('atividades', { ...dados, modalidade: 'manual' });
    confirmarGravacao(db, 'Atividade registrada no banco.');
  } };
}
export function novaAtividade(db, data) {
  let modo = 'manual';
  const corpo = h('div');
  const d = modal('Nova atividade', corpo);
  const desenhar = () => {
    let form;
    if (modo === 'manual') {
      const m = formManual(db, null, data), erro = h('p.erro-form', { role: 'alert' });
      form = h('form.form', { onsubmit: (e) => { e.preventDefault(); const r = m.salvar(Object.fromEntries(new FormData(e.target))); if (r) erro.textContent = r; else d.close(); } },
        m.campos, erro, h('div.acoes', {}, h('button', { type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button.primario', {}, 'Salvar')));
    } else {
      const s = C.seletores(db);
      form = h('form.form', { onsubmit: (e) => {
        e.preventDefault();
        if (sessaoAtiva(db)) return toast('Já existe um cronômetro em andamento. Conclua ou cancele antes.', 'aviso');
        db.cronometro('iniciar', crypto.randomUUID(), { disciplina_id: s.d.value, materia_id: s.m.value || null });
        d.close(); confirmarGravacao(db, 'Cronômetro iniciado e salvo.');
      } }, s.campos, h('p.ajuda', {}, 'Data e duração são calculadas automaticamente.'),
      h('div.acoes', {}, h('button', { type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button.primario', {}, 'INICIAR ATIVIDADE')));
    }
    corpo.replaceChildren(subabas([['manual', 'Manual'], ['cron', 'Cronômetro']], modo, (x) => { modo = x; desenhar(); }), form);
  };
  desenhar();
}
export function painelCronometro(db) {
  const s = sessaoAtiva(db);
  if (!s) return null;
  const acao = (a, msg) => { db.cronometro(a, s.id); confirmarGravacao(db, msg); };
  return h('div.cronometro', {},
    h('div', {}, h('small', {}, s.status === 'pausado' ? 'Pausado' : 'Estudando'), h('strong', {}, C.nome(db, 'disciplinas', s.disciplina_id)),
      h('span', {}, s.materia_id ? C.nome(db, 'materias', s.materia_id) : '')),
    h('output', { id: 'relogio' }, fmtTempo(tempoDecorrido(s))),
    h('div.acoes', {}, s.status === 'rodando' ? h('button', { onclick: () => acao('pausar', 'Pausado.') }, '⏸ Pausar') : h('button', { onclick: () => acao('retomar', 'Retomado.') }, '▶ Retomar'),
      h('button.primario', { onclick: () => acao('concluir', 'Atividade concluída e registrada.') }, '✔ Concluir'),
      h('button', { onclick: async () => { if (await confirmar('Cancelar o cronômetro? O tempo não será registrado.', 'Cancelar cronômetro')) acao('cancelar', 'Cronômetro cancelado.'); } }, 'Cancelar')));
}

function detalhes(db, a) {
  const l = [['Disciplina', C.nome(db, 'disciplinas', a.disciplina_id)], ['Matéria', a.materia_id ? C.nome(db, 'materias', a.materia_id) : '—'], ['Data', D.br(a.data)],
    ['Duração', fmtTempo(a.duracao_seg)], ['Modalidade', a.modalidade === 'manual' ? 'Manual' : 'Cronômetro'], ['Início', D.hora(a.inicio) || '—'], ['Término', D.hora(a.fim) || '—'], ['Observações', a.observacoes || '—']];
  modal('Detalhes da atividade', h('dl', {}, l.map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])));
}
const editar = (db, a) => { const m = formManual(db, a); formulario('Editar registro', m.campos, m.salvar); };

function calendario(db, todas, redesenhar) {
  const ini = `${est.mes}-01`, fim = D.fimMes(est.mes), dias = [];
  for (let d = D.inicioSemana(ini); d <= fim || D.diaSemana(d) !== 0; d = D.somaDias(d, 1)) dias.push(d);
  const porDia = agrupar(todas, (a) => a.data);
  const abrir = (d) => {
    const l = porDia.get(d) || [];
    const m = modal(`${D.br(d)} — ${fmtTempo(soma(l, (a) => a.duracao_seg))}`, h('div.pilha', {},
      l.length ? l.map((a) => h('div.item', {}, h('button.link', { onclick: () => detalhes(db, a) }, `${C.nome(db, 'disciplinas', a.disciplina_id)} · ${fmtTempo(a.duracao_seg)}`),
        h('button.icone', { title: 'Editar', onclick: () => { m.close(); editar(db, a); } }, '✎'),
        h('button.icone', { title: 'Excluir', onclick: async () => { m.close(); await C.excluirComConfirmacao(db, 'atividades', a.id, 'Excluir este registro de estudo?'); } }, '🗑'))) : h('p.ajuda', {}, 'Nenhum estudo neste dia.'),
      d <= D.hoje() ? h('button.primario', { onclick: () => { m.close(); novaAtividade(db, d); } }, '+ Nova atividade neste dia') : null));
  };
  return h('div.card', {}, h('div.barra-acoes', {}, h('button', { onclick: () => { est.mes = D.somaMes(est.mes, -1); redesenhar(); } }, '←'), h('h3', {}, D.nomeMes(est.mes)),
    h('button', { onclick: () => { est.mes = D.somaMes(est.mes, 1); redesenhar(); } }, '→')),
    h('div.calendario', {}, ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((d) => h('b', {}, d)), dias.map((d) => {
      const l = porDia.get(d) || [];
      return h('button', { class: `dia ${D.mesDe(d) !== est.mes ? 'fora' : ''} ${l.length ? 'estudou' : ''} ${d === D.hoje() ? 'hoje' : ''}`, onclick: () => abrir(d),
        'aria-label': `${D.br(d)}: ${l.length} atividades` }, h('span', {}, +d.slice(8)),
      l.length ? [h('strong', {}, curto(soma(l, (a) => a.duracao_seg))), h('small', {}, `${l.length} ativ.`),
        h('i', {}, [...new Set(l.map((a) => a.disciplina_id))].map((id) => h('b', { style: `background:${C.corDe(db, id)}`, title: C.nome(db, 'disciplinas', id) })))] : null);
    })));
}
const curto = (s) => s >= 3600 ? `${Math.floor(s / 3600)}h${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}` : `${Math.max(1, Math.round(s / 60))}min`;

function historico(db, todas, redesenhar) {
  const f = est.f;
  const filtro = (k) => ({ value: f[k] || '', 'data-foco': `h-${k}`, onchange: (e) => { f[k] = e.target.value; if (k === 'disciplina') f.materia = ''; redesenhar(); } });
  const filtrada = todas.filter((a) => (f.data ? a.data === f.data : (f.de || f.ate ? (!f.de || a.data >= f.de) && (!f.ate || a.data <= f.ate) : D.mesDe(a.data) === est.mes))
    && (!f.disciplina || a.disciplina_id === f.disciplina) && (!f.materia || a.materia_id === f.materia) && (!f.modalidade || a.modalidade === f.modalidade)
    && (!f.min || a.duracao_seg >= f.min * 60) && (!f.max || a.duracao_seg <= f.max * 60));
  const [campoO, dir] = est.ordem.split('-');
  const chave = { data: (a) => a.data + (a.inicio || a.criado_em), dur: (a) => String(a.duracao_seg).padStart(6, '0'), disc: (a) => C.nome(db, 'disciplinas', a.disciplina_id) }[campoO];
  filtrada.sort((a, b) => chave(a).localeCompare(chave(b)) * (dir === 'desc' ? -1 : 1));
  return h('div.card', {}, h('h3', {}, `Histórico — ${f.data || f.de || f.ate ? 'período filtrado' : D.nomeMes(est.mes)}`),
    h('div.filtros', {}, campo('Data', h('input', { type: 'date', ...filtro('data') })), campo('De', h('input', { type: 'date', ...filtro('de') })), campo('Até', h('input', { type: 'date', ...filtro('ate') })),
      campo('Disciplina', h('select', filtro('disciplina'), opcoes(C.disciplinas(db), 'nome', 'Todas'))),
      campo('Matéria', h('select', filtro('materia'), opcoes(C.materiasDe(db, f.disciplina), 'nome', 'Todas'))),
      campo('Modalidade', h('select', filtro('modalidade'), opcoes([['manual', 'Manual'], ['cronometro', 'Cronômetro']], '1', 'Todas'))),
      campo('Mín. (min)', h('input', { type: 'number', min: 0, ...filtro('min') })), campo('Máx. (min)', h('input', { type: 'number', min: 0, ...filtro('max') })),
      campo('Ordenar', h('select', { value: est.ordem, onchange: (e) => { est.ordem = e.target.value; redesenhar(); } }, opcoes([['data-desc', 'Mais recentes'], ['data-asc', 'Mais antigas'], ['dur-desc', 'Maior duração'], ['dur-asc', 'Menor duração'], ['disc-asc', 'Disciplina A–Z']], '1'))),
      h('button', { onclick: () => { est.f = {}; redesenhar(); } }, 'Limpar')),
    h('p.ajuda', {}, `${filtrada.length} registro(s) · ${fmtTempo(soma(filtrada, (a) => a.duracao_seg))}`),
    tabela(['Data', 'Disciplina', 'Matéria', 'Duração', 'Modalidade', 'Ações'], filtrada.map((a) => [D.br(a.data) + (a.inicio ? ` ${D.hora(a.inicio)}` : ''), C.nome(db, 'disciplinas', a.disciplina_id),
      a.materia_id ? C.nome(db, 'materias', a.materia_id) : '—', fmtTempo(a.duracao_seg),
      h('span', {}, a.modalidade === 'manual' ? 'Manual' : 'Cronômetro', db.pendente(a.id) ? h('span.selo.aviso', {}, 'não enviada') : null),
      h('span.botoes', {}, h('button.icone', { title: 'Detalhes', onclick: () => detalhes(db, a) }, '👁'), h('button.icone', { title: 'Editar', onclick: () => editar(db, a) }, '✎'),
        h('button.icone', { title: 'Excluir', onclick: () => C.excluirComConfirmacao(db, 'atividades', a.id, 'Excluir este registro de estudo?') }, '🗑'))]), 'Nenhuma atividade encontrada.'));
}

function telaDisciplinas(db, todas) {
  const total = soma(todas, (a) => a.duracao_seg);
  const porDisc = new Map(tempoPor(todas, (a) => a.disciplina_id).map((x) => [x.chave, x]));
  const lista = C.disciplinas(db).sort((a, b) => (porDisc.get(b.id)?.seg || 0) - (porDisc.get(a.id)?.seg || 0));
  // disciplinas excluídas continuam contando no histórico
  const excl = [...porDisc.keys()].filter((id) => db.um('disciplinas', id)?.excluido_em);
  const meses = [...porMes(todas)].sort();
  const top = tempoPor(todas, (a) => a.disciplina_id).slice(0, 5);
  return h('div.pilha', {},
    h('div.barra-acoes', {}, h('span.espaco'), h('button.primario', { onclick: () => C.editarDisciplina(db) }, '+ NOVA DISCIPLINA')),
    h('div.kpis', {}, card('Tempo total', fmtTempo(total)), card('Atividades', String(todas.length)), card('Disciplinas estudadas', String(porDisc.size)),
      card('Mais estudada', top[0] ? C.nome(db, 'disciplinas', top[0].chave) : '—', top[0] ? fmtPct(top[0].pct) : '')),
    h('div.grade2', {},
      h('div.card', {}, h('h3', {}, 'Participação'), rosca(tempoPor(todas, (a) => a.disciplina_id).map((x) => ({ rotulo: C.nome(db, 'disciplinas', x.chave), valor: x.seg, texto: fmtPct(x.pct), cor: C.corDe(db, x.chave) })), curto(total))),
      h('div.card', {}, h('h3', {}, 'Ranking'), barras(tempoPor(todas, (a) => a.disciplina_id).map((x, i) => ({ rotulo: `${i + 1}º ${C.nome(db, 'disciplinas', x.chave)}`, valor: x.seg, texto: `${fmtTempo(x.seg)} — ${fmtPct(x.pct)}`, cor: C.corDe(db, x.chave) }))))),
    h('div.card', {}, h('h3', {}, 'Evolução mensal (horas)'), linhas(meses.map(([m]) => `${m.slice(5)}/${m.slice(2, 4)}`), [
      { nome: 'Total', valores: meses.map(([, l]) => soma(l, (a) => a.duracao_seg) / 3600) },
      ...top.slice(0, 3).map((t) => ({ nome: C.nome(db, 'disciplinas', t.chave), cor: C.corDe(db, t.chave), valores: meses.map(([, l]) => soma(l.filter((a) => a.disciplina_id === t.chave), (a) => a.duracao_seg) / 3600) }))])),
    !lista.length ? vazio('Nenhuma disciplina cadastrada.', h('button.primario', { onclick: () => C.instalarPlanoSugerido(db) }, 'Instalar plano sugerido')) :
      lista.map((d) => {
        const x = porDisc.get(d.id) || { seg: 0, n: 0, pct: 0 };
        const da = todas.filter((a) => a.disciplina_id === d.id);
        const porMat = new Map(tempoPor(da, (a) => a.materia_id || '').map((y) => [y.chave, y]));
        return h('details.card', { 'data-chave': `disc-${d.id}` }, h('summary', {}, h('span', {}, h('b.ponto', { style: `background:${d.cor}` }), d.nome), h('span', {}, `${fmtTempo(x.seg)} — ${fmtPct(x.pct)} · ${x.n} ativ.`), barra(x.pct, d.cor)),
          d.observacoes ? h('p.ajuda', {}, d.observacoes) : null,
          h('div.barra-acoes', {}, h('button', { onclick: () => C.editarDisciplina(db, d) }, '✎ Editar disciplina'), h('button', { onclick: () => C.editarMateria(db, null, d.id) }, '+ Matéria'),
            h('button.perigo', { onclick: () => C.excluirComConfirmacao(db, 'disciplinas', d.id, `Excluir “${d.nome}”? Os registros de estudo já feitos são preservados no histórico.`) }, 'Excluir disciplina')),
          tabela(['Matéria', 'Tempo', '% da disciplina', 'Atividades', 'Ações'], [...C.materiasDe(db, d.id).map((m) => {
            const y = porMat.get(m.id) || { seg: 0, n: 0 };
            return [m.nome, fmtTempo(y.seg), fmtPct(pct(y.seg, x.seg)), y.n, h('span.botoes', {}, h('button.icone', { title: 'Editar', onclick: () => C.editarMateria(db, m, d.id) }, '✎'),
              h('button.icone', { title: 'Excluir', onclick: () => C.excluirComConfirmacao(db, 'materias', m.id, `Excluir a matéria “${m.nome}”? O histórico é preservado.`) }, '🗑'))];
          }), ...(porMat.get('') ? [['(sem matéria)', fmtTempo(porMat.get('').seg), fmtPct(pct(porMat.get('').seg, x.seg)), porMat.get('').n, '']] : [])], 'Nenhuma matéria.'));
      }),
    excl.length ? h('p.ajuda', {}, `Inclui tempo de ${excl.length} disciplina(s) excluída(s): ${excl.map((id) => C.nome(db, 'disciplinas', id)).join(', ')}.`) : null);
}

export function desenharRegistro(db, redesenhar) {
  est.mes ||= D.mesDe(D.hoje() < '2027-01-01' ? '2027-01-01' : D.hoje());
  const todas = atividades(db);
  return h('div.pilha', {}, subabas([['atividades', 'Atividades'], ['disciplinas', 'Disciplinas']], est.aba, (a) => { est.aba = a; redesenhar(); }),
    est.aba === 'atividades' ? h('div.pilha', {},
      h('div.barra-acoes', {}, h('span.espaco'), h('button.primario', { onclick: () => C.disciplinas(db).length ? novaAtividade(db) : toast('Cadastre uma disciplina primeiro.', 'aviso') }, '+ NOVA ATIVIDADE')),
      calendario(db, todas, redesenhar), historico(db, todas, redesenhar)) : telaDisciplinas(db, todas));
}
