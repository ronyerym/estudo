import { h, card, opcoes, campo, formulario, confirmarGravacao, barra, subabas, vazio, toast } from '../ui/dom.js';
import { barras, linhas, rosca, tabela } from '../ui/graficos.js';
import * as C from '../ui/comum.js';
import * as D from '../domain/datas.js';
import { desempenho, fmtPct, agrupar, pct, porSemana } from '../domain/calc.js';
import { perfil, MINIMO } from '../domain/bancas.js';
import { idDe } from '../data/sync.js';

const est = { aba: 'registro', disc: '', banca: 'cebraspe', busca: '', resultado: '', ordem: 'criado-desc', rascunho: {}, de: '', ate: '' };
const norm = (s) => String(s || '').trim().toLowerCase();
const RES = [['acerto', 'Acertei'], ['erro', 'Errei']];
const ordenar = (l) => {
  const [c, d] = est.ordem.split('-');
  const k = { criado: (q) => String(q.criado_em), numero: (q) => q.numero, assunto: (q) => q.assunto || '', resultado: (q) => q.resultado || '' }[c];
  return l.sort((a, b) => k(a).localeCompare(k(b), 'pt-BR', { numeric: true }) * (d === 'desc' ? -1 : 1));
};
const duplicada = (db, q, ignorar) => db.vivos('questoes').some((x) => x.id !== ignorar && x.materia_id === q.materia_id && x.banca_id === q.banca_id && norm(x.numero) === norm(q.numero));

function editar(db, q) {
  formulario('Editar questão', [
    campo('Número de questões / identificação', h('input', { name: 'numero', required: true, value: q.numero })),
    campo('Assunto', h('input', { name: 'assunto', value: q.assunto || '' })),
    campo('Dica', h('textarea', { name: 'dica', rows: 4 }, q.dica || '')),
    campo('Acertei ou errei', h('select', { name: 'resultado', value: q.resultado || '' }, opcoes(RES, '1', 'Sem resultado'))),
  ], (v) => {
    if (duplicada(db, { ...q, numero: v.numero }, q.id)) return 'Já existe uma questão com essa identificação nesta matéria e banca.';
    db.alterar('questoes', q.id, { numero: v.numero.trim(), assunto: v.assunto || null, dica: v.dica || null, resultado: v.resultado || null });
    confirmarGravacao(db);
  });
}

function blocoMateria(db, m, redesenhar) {
  const banca = est.banca, chave = `${m.id}|${banca}`;
  const todas = db.vivos('questoes').filter((q) => q.materia_id === m.id && q.banca_id === banca);
  const total = db.vivos('totais_questoes').find((t) => t.materia_id === m.id && t.banca_id === banca)?.total ?? 0;
  const b = norm(est.busca);
  const lista = ordenar(todas.filter((q) => (!b || norm(`${q.numero} ${q.assunto} ${q.dica}`).includes(b)) && (!est.resultado || (est.resultado === 'sem' ? !q.resultado : q.resultado === est.resultado))));
  const p = pct(todas.length, total), des = desempenho(todas);
  const r = est.rascunho[chave] ||= { numero: '', assunto: '', dica: '', resultado: '' };
  const entrada = (k, extra) => h(k === 'dica' ? 'textarea' : 'input', { 'data-foco': `${chave}-${k}`, value: r[k], oninput: (e) => { r[k] = e.target.value; }, ...extra });
  const adicionar = (e) => {
    e.preventDefault();
    if (!r.numero.trim()) return toast('Informe o número ou a identificação da questão.', 'aviso');
    const q = { disciplina_id: m.disciplina_id, materia_id: m.id, banca_id: banca, numero: r.numero.trim() };
    if (duplicada(db, q)) return toast('Questão já registrada nesta matéria e banca — não foi contada de novo.', 'aviso');
    db.inserir('questoes', { ...q, assunto: r.assunto.trim() || null, dica: r.dica.trim() || null, resultado: r.resultado || null, data_registro: D.hoje() });
    delete est.rascunho[chave];
    confirmarGravacao(db, 'Questão salva.');
  };
  const inputTotal = h('input', { type: 'number', min: 0, value: total || '', 'data-foco': `${chave}-total`, placeholder: 'ex.: 200' });
  const salvarTotal = async () => {
    const n = Number(inputTotal.value);
    if (!Number.isInteger(n) || n < 0) return toast('Informe um número inteiro.', 'aviso');
    const ex = db.todos('totais_questoes').find((t) => t.materia_id === m.id && t.banca_id === banca);
    const id = ex?.id || await idDe(`${db.uid}|total|${m.id}|${banca}`);
    db.salvar('totais_questoes', id, { materia_id: m.id, banca_id: banca, total: n });
    confirmarGravacao(db, 'Total salvo.');
  };
  return h('details.card', { 'data-chave': `mat-${chave}` }, h('summary', {}, h('span', {}, m.nome), h('span', {}, `${todas.length} questões · ${des.respondidas ? fmtPct(des.pctAcerto) + ' de acerto' : 'sem resultados'}`)),
    h('div.painel-total', {}, campo('Total de questões informado', inputTotal), h('button', { onclick: salvarTotal }, 'Salvar total'),
      h('div', {}, h('p', {}, `Total informado: ${total} · Registradas: ${todas.length} · Restantes: ${Math.max(0, total - todas.length)} · Preenchido: ${total ? fmtPct(p) : '—'}`), barra(p),
        total && todas.length > total ? h('p.alerta', {}, `Os registros ultrapassam o total informado (${fmtPct(p)}). Nada foi ocultado.`) : null)),
    h('div.rolagem', {}, h('table.responsiva.questoes', {}, h('thead', {}, h('tr', {}, ['Número de questões', 'Assunto', 'Dica', 'Acertei ou errei', ''].map((c) => h('th', {}, c)))),
      h('tbody', {},
        h('tr.nova', {}, h('td', { 'data-th': 'Número' }, entrada('numero', { placeholder: 'Nº / ID', 'aria-label': 'Número', onkeydown: (e) => { if (e.key === 'Enter') adicionar(e); } })),
          h('td', { 'data-th': 'Assunto' }, entrada('assunto', { placeholder: 'Assunto', 'aria-label': 'Assunto' })), h('td', { 'data-th': 'Dica' }, entrada('dica', { placeholder: 'Dica', rows: 1, 'aria-label': 'Dica' })),
          h('td', { 'data-th': 'Resultado' }, h('select', { 'aria-label': 'Resultado', 'data-foco': `${chave}-res`, value: r.resultado, onchange: (e) => { r.resultado = e.target.value; } }, opcoes(RES, '1', 'Sem resultado'))),
          h('td', {}, h('button.primario', { onclick: adicionar }, 'Adicionar'))),
        lista.map((q) => h('tr', {}, h('td', { 'data-th': 'Número', title: `Registrada em ${D.br(q.data_registro)}` }, q.numero, db.pendente(q.id) ? h('span.selo.aviso', {}, 'não enviada') : null),
          h('td', { 'data-th': 'Assunto' }, q.assunto || ''), h('td.dica', { 'data-th': 'Dica' }, q.dica || ''),
          h('td', { 'data-th': 'Resultado' }, q.resultado ? h(`span.selo.${q.resultado === 'acerto' ? 'ok' : 'erro'}`, {}, q.resultado === 'acerto' ? 'Acertei' : 'Errei') : h('span.selo.pend', {}, '—')),
          h('td.botoes', {}, h('button.icone', { title: 'Editar', onclick: () => editar(db, q) }, '✎'), h('button.icone', { title: 'Excluir', onclick: () => C.excluirComConfirmacao(db, 'questoes', q.id, 'Excluir esta questão?') }, '🗑'))))))));
}

const grupos = (db, qs, chave, tabelaNome) => [...agrupar(qs, (q) => q[chave])].map(([id, l]) => ({ id, nome: C.nome(db, tabelaNome, id), ...desempenho(l) })).filter((g) => g.respondidas);
const tabDes = (titulo, linhasD) => h('div.card', {}, h('h3', {}, titulo), tabela(['Nome', 'Respondidas', 'Acertos', 'Erros', '% acerto', '% erro'],
  linhasD.map((g) => [g.nome, g.respondidas, g.acertos, g.erros, fmtPct(g.pctAcerto), fmtPct(g.pctErro)]), 'Sem questões respondidas.'));

function telaDesempenho(db, redesenhar) {
  const qs = db.vivos('questoes').filter((q) => (!est.de || q.data_registro >= est.de) && (!est.ate || q.data_registro <= est.ate));
  const g = desempenho(qs), mats = grupos(db, qs, 'materia_id', 'materias'), sem = [...porSemana(qs.filter((q) => q.resultado), 'data_registro')].sort();
  return h('div.pilha', {},
    h('div.barra-acoes', {}, campo('Período de', h('input', { type: 'date', value: est.de, onchange: (e) => { est.de = e.target.value; redesenhar(); } })),
      campo('até', h('input', { type: 'date', value: est.ate, onchange: (e) => { est.ate = e.target.value; redesenhar(); } }))),
    h('div.kpis', {}, card('Respondidas', String(g.respondidas), `${qs.length - g.respondidas} sem resultado`), card('Acertos', String(g.acertos), fmtPct(g.pctAcerto)), card('Erros', String(g.erros), fmtPct(g.pctErro))),
    h('div.grade2', {}, h('div.card', {}, h('h3', {}, 'Acertos e erros'), rosca([{ rotulo: 'Acertos', valor: g.acertos, texto: String(g.acertos), cor: '#15803d' }, { rotulo: 'Erros', valor: g.erros, texto: String(g.erros), cor: '#b91c1c' }], g.respondidas ? fmtPct(g.pctAcerto) : '')),
      h('div.card', {}, h('h3', {}, 'Evolução semanal'), linhas(sem.map(([s]) => D.brCurto(s)), [{ nome: '% de acerto', valores: sem.map(([, l]) => desempenho(l).pctAcerto) }], { max: 100, sufixo: '%' }))),
    h('div.grade2', {}, h('div.card', {}, h('h3', {}, 'Matérias com maior índice de erro'), barras(mats.filter((m) => m.erros).sort((a, b) => b.pctErro - a.pctErro).slice(0, 8).map((m) => ({ rotulo: m.nome, valor: m.pctErro, texto: `${fmtPct(m.pctErro)} (n=${m.respondidas})`, cor: '#b91c1c' })), { max: 100 })),
      h('div.card', {}, h('h3', {}, 'Matérias com maior índice de acerto'), barras(mats.filter((m) => m.acertos).sort((a, b) => b.pctAcerto - a.pctAcerto).slice(0, 8).map((m) => ({ rotulo: m.nome, valor: m.pctAcerto, texto: `${fmtPct(m.pctAcerto)} (n=${m.respondidas})`, cor: '#15803d' })), { max: 100 }))),
    tabDes('Por banca', grupos(db, qs, 'banca_id', 'bancas')), tabDes('Por disciplina', grupos(db, qs, 'disciplina_id', 'disciplinas')), tabDes('Por matéria', mats),
    h('div.card', {}, h('h3', {}, 'Por questão'), tabela(['Data', 'Banca', 'Matéria', 'Questão', 'Resultado'],
      qs.slice().sort((a, b) => b.data_registro.localeCompare(a.data_registro)).slice(0, 200).map((q) => [D.br(q.data_registro), C.nome(db, 'bancas', q.banca_id), C.nome(db, 'materias', q.materia_id), q.numero, q.resultado === 'acerto' ? 'Acertei' : q.resultado === 'erro' ? 'Errei' : '—']))));
}

function telaBancas(db, redesenhar) {
  const qs = db.vivos('questoes').filter((q) => !est.disc || q.disciplina_id === est.disc);
  return h('div.pilha', {},
    h('div.barra-acoes', {}, campo('Disciplina', h('select', { value: est.disc, onchange: (e) => { est.disc = e.target.value; redesenhar(); } }, opcoes(C.disciplinas(db), 'nome', 'Todas')))),
    h('p.ajuda', {}, `A análise descreve apenas as questões que você registrou (classificação automática por palavras da dica). Com menos de ${MINIMO} questões respondidas por banca, não há base para afirmar um padrão.`),
    C.bancas(db).map((b) => {
      const l = qs.filter((q) => q.banca_id === b.id), p = perfil(l);
      return h('div.card', {}, h('h3', {}, b.nome, ' ', h(`span.selo.${p.suficiente ? 'ok' : 'aviso'}`, {}, p.suficiente ? 'amostra mínima atingida' : 'dados insuficientes')),
        h('p', {}, `${l.length} registradas · ${p.respondidas} respondidas · ${p.comDica} com dica · ${p.respondidas ? fmtPct(p.pctErro) + ' de erro' : 'sem resultados'}`),
        !l.length ? vazio('Sem registros desta banca.') : [
          !p.suficiente ? h('p.alerta', {}, `Limitação: faltam ${Math.max(0, MINIMO - p.respondidas)} questões respondidas. Os agrupamentos abaixo são apenas descritivos.`) : null,
          h('h4', {}, 'Características e padrões de cobrança nas dicas'), tabela(['Classificação', 'Ocorrências', '% das dicas', '% de erro', 'Exemplos (texto original)'],
            p.padroes.map((x) => [x.nome, x.n, fmtPct(x.pct), fmtPct(x.erro), h('ul', {}, x.exemplos.map((d) => h('li', {}, d)))]), 'Nenhuma classificação encontrada nas dicas.'),
          h('h4', {}, 'Assuntos mais registrados'), tabela(['Assunto', 'Questões', '% de erro', 'Dicas originais'], p.assuntos.slice(0, 10).map((a) => [a.nome, a.n, a.respondidas ? fmtPct(a.pctErro) : '—', h('details', {}, h('summary', {}, `${a.dicas.length} dica(s)`), h('ul', {}, a.dicas.map((d) => h('li', {}, d))))])),
          h('h4', {}, 'Temas recorrentes (palavras nas dicas)'), p.termos.length ? h('p.chips', {}, p.termos.map(([t, n]) => h('span.selo.pend', {}, `${t} · ${n}`))) : h('p.ajuda', {}, 'Ainda não há termos repetidos.')]);
    }),
    h('div.card', {}, h('h3', {}, 'Diferenças entre as bancas'), tabela(['Banca', 'Respondidas', '% acerto', 'Classificação mais frequente', 'Assunto com mais erros'], C.bancas(db).map((b) => {
      const p = perfil(qs.filter((q) => q.banca_id === b.id)), pior = p.assuntos.filter((a) => a.erros).sort((a, c) => c.erros - a.erros)[0];
      return [b.nome, p.respondidas, p.respondidas ? fmtPct(p.pctAcerto) : '—', p.suficiente ? p.padroes[0]?.nome || '—' : 'dados insuficientes', pior ? `${pior.nome} (${pior.erros})` : '—'];
    }))));
}

export function desenharQuestoes(db, redesenhar) {
  const ds = C.disciplinas(db);
  if (!ds.length) return vazio('Cadastre disciplinas (ou instale o plano sugerido) para registrar questões.', h('button.primario', { onclick: () => C.instalarPlanoSugerido(db) }, 'Instalar plano sugerido'));
  let corpo;
  if (est.aba === 'desempenho') corpo = telaDesempenho(db, redesenhar);
  else if (est.aba === 'bancas') corpo = telaBancas(db, redesenhar);
  else {
    const disc = ds.find((d) => d.id === est.disc) || ds[0];
    const mats = C.materiasDe(db, disc.id);
    corpo = h('div.duas-colunas', {},
      h('nav.lista-disc', { 'aria-label': 'Disciplinas' }, ds.map((d) => {
        const p = desempenho(db.vivos('questoes').filter((q) => q.disciplina_id === d.id));
        return h('button', { class: d.id === disc.id ? 'ativa' : null, onclick: () => { est.disc = d.id; redesenhar(); } }, h('b.ponto', { style: `background:${d.cor}` }), d.nome, h('small', {}, p.respondidas ? `${p.respondidas} · ${fmtPct(p.pctAcerto)}` : ''));
      })),
      h('div.pilha', {}, h('h3', {}, disc.nome),
        subabas(C.bancas(db).map((b) => [b.id, b.nome]), est.banca, (b) => { est.banca = b; redesenhar(); }),
        h('div.barra-acoes', {}, h('input', { type: 'search', placeholder: 'Pesquisar questão, assunto ou dica…', 'data-foco': 'q-busca', value: est.busca, oninput: (e) => { est.busca = e.target.value; redesenhar(); } }),
          h('select', { 'aria-label': 'Filtrar resultado', value: est.resultado, onchange: (e) => { est.resultado = e.target.value; redesenhar(); } }, opcoes([...RES, ['sem', 'Sem resultado']], '1', 'Todos os resultados')),
          h('select', { 'aria-label': 'Ordenar', value: est.ordem, onchange: (e) => { est.ordem = e.target.value; redesenhar(); } }, opcoes([['criado-desc', 'Mais recentes'], ['criado-asc', 'Mais antigas'], ['numero-asc', 'Número'], ['assunto-asc', 'Assunto'], ['resultado-desc', 'Resultado']], '1')),
          h('button', { onclick: () => C.editarMateria(db, null, disc.id) }, '+ Matéria')),
        mats.length ? mats.map((m) => blocoMateria(db, m, redesenhar)) : vazio('Esta disciplina ainda não tem matérias.')));
  }
  return h('div.pilha', {}, subabas([['registro', 'Registro de questões'], ['desempenho', 'Desempenho'], ['bancas', 'Perfil das bancas']], est.aba, (a) => { est.aba = a; redesenhar(); }), corpo);
}
