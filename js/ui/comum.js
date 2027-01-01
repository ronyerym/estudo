// Consultas compartilhadas: um único cadastro de disciplinas/matérias para as quatro abas.
import { h, opcoes, campo, formulario, confirmar, confirmarGravacao, toast } from './dom.js';
import { DISCIPLINAS } from '../domain/curriculo.js';
import { idDe } from '../data/sync.js';

export const disciplinas = (db) => db.vivos('disciplinas').sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
export const materiasDe = (db, id) => db.vivos('materias').filter((m) => m.disciplina_id === id).sort((a, b) => a.ordem - b.ordem);
export const assuntosDe = (db, id) => db.vivos('assuntos').filter((a) => a.materia_id === id).sort((a, b) => a.ordem - b.ordem);
export const areasDe = (db, id) => db.vivos('disciplina_areas').filter((x) => x.disciplina_id === id).map((x) => x.area_id);
export const areas = (db) => db.todos('areas').sort((a, b) => a.ordem - b.ordem);
export const bancas = (db) => db.todos('bancas').sort((a, b) => a.ordem - b.ordem);
export const nome = (db, t, id) => db.um(t, id)?.nome ?? '—';
export const corDe = (db, id) => db.um('disciplinas', id)?.cor || '#64748b';

// Selects encadeados disciplina → matéria
export function seletores(db, { disciplina_id = '', materia_id = '', exigirMateria = false, aoMudar } = {}) {
  const m = h('select', { name: 'materia_id', required: exigirMateria });
  const encher = (d, sel) => { m.replaceChildren(...opcoes(materiasDe(db, d), 'nome', exigirMateria ? 'Selecione…' : '(sem matéria)').filter(Boolean)); m.value = sel || ''; };
  const d = h('select', { name: 'disciplina_id', required: true, value: disciplina_id, onchange: () => { encher(d.value); aoMudar?.(); } }, opcoes(disciplinas(db), 'nome', 'Selecione…'));
  encher(disciplina_id, materia_id);
  return { d, m, campos: [campo('Disciplina', d), campo('Matéria', m)] };
}

export async function instalarPlanoSugerido(db) {
  let o = disciplinas(db).length;
  for (const def of DISCIPLINAS) {
    const id = await idDe(`${db.uid}|disc|${def.nome}`);
    if (db.um('disciplinas', id) || disciplinas(db).some((d) => d.nome === def.nome)) continue;
    db.inserir('disciplinas', { id, nome: def.nome, cor: def.cor, ordem: o++ });
    for (const a of def.areas) db.inserir('disciplina_areas', { id: await idDe(`${id}|${a}`), disciplina_id: id, area_id: a });
    for (const [i, linha] of def.materias.entries()) {
      // "Nome (…): assunto; assunto"
      const corte = linha.indexOf(': ');
      const nomeM = corte < 0 ? linha : linha.slice(0, corte), subs = corte < 0 ? [] : linha.slice(corte + 2).split('; ');
      const mid = await idDe(`${id}|${nomeM}`);
      db.inserir('materias', { id: mid, disciplina_id: id, nome: nomeM, ordem: i, prioridade: i < 2 ? 1 : i < 5 ? 2 : 3 });
      for (const [j, s] of subs.entries()) db.inserir('assuntos', { id: await idDe(`${mid}|${s}`), materia_id: mid, nome: s, ordem: j });
    }
  }
  return confirmarGravacao(db, 'Disciplinas e matérias sugeridas gravadas.');
}

export function editarDisciplina(db, disc) {
  const atuais = disc ? areasDe(db, disc.id) : [];
  const linhas = disc ? materiasDe(db, disc.id).map((m) => m.nome) : [];
  const ta = h('textarea', { name: 'materias', rows: 8, placeholder: 'Uma matéria por linha' }); ta.value = linhas.join('\n');
  formulario(disc ? 'Editar disciplina' : 'Nova disciplina', [
    campo('Nome da disciplina', h('input', { name: 'nome', required: true, value: disc?.nome || '' })),
    campo('Matérias/assuntos vinculados (uma por linha)', ta),
    campo('Cor de identificação', h('input', { type: 'color', name: 'cor', value: disc?.cor || '#3b6fd4' })),
    h('fieldset', {}, h('legend', {}, 'Áreas do concurso'), areas(db).map((a) =>
      h('label.check', {}, h('input', { type: 'checkbox', name: `area_${a.id}`, checked: atuais.includes(a.id) }), a.nome))),
    campo('Observações', h('input', { name: 'observacoes', value: disc?.observacoes || '' })),
  ], async (v) => {
    const n = v.nome.trim();
    if (disciplinas(db).some((d) => d.id !== disc?.id && d.nome.toLowerCase() === n.toLowerCase())) return 'Já existe uma disciplina com este nome.';
    const dados = { nome: n, cor: v.cor, observacoes: v.observacoes || null };
    const id = disc ? (db.alterar('disciplinas', disc.id, dados), disc.id) : db.inserir('disciplinas', { ...dados, ordem: disciplinas(db).length }).id;
    for (const a of areas(db)) {
      const vid = await idDe(`${id}|${a.id}`);
      const ex = db.todos('disciplina_areas').find((x) => x.disciplina_id === id && x.area_id === a.id);
      if (v[`area_${a.id}`] && !ex) db.inserir('disciplina_areas', { id: vid, disciplina_id: id, area_id: a.id });
      else if (ex && !!v[`area_${a.id}`] === !!ex.excluido_em) db.alterar('disciplina_areas', ex.id, { excluido_em: v[`area_${a.id}`] ? null : new Date().toISOString() });
    }
    // acrescenta as linhas novas; exclusão e renomeação são feitas matéria a matéria
    const existentes = materiasDe(db, id).map((m) => m.nome.toLowerCase());
    let o = existentes.length;
    for (const l of [...new Set(v.materias.split('\n').map((x) => x.trim()).filter(Boolean))]) {
      if (!linhas.includes(l) && !existentes.includes(l.toLowerCase())) db.inserir('materias', { disciplina_id: id, nome: l, ordem: o++ });
    }
    confirmarGravacao(db);
  });
}
export function editarMateria(db, materia, disciplinaId) {
  const ta = h('textarea', { name: 'assuntos', rows: 5, placeholder: 'Um assunto por linha' });
  const subs = materia ? assuntosDe(db, materia.id).map((a) => a.nome) : [];
  ta.value = subs.join('\n');
  formulario(materia ? 'Editar matéria' : 'Nova matéria', [
    campo('Nome da matéria', h('input', { name: 'nome', required: true, value: materia?.nome || '' })),
    campo('Prioridade', h('select', { name: 'prioridade', value: materia?.prioridade || 2 }, opcoes([[1, 'Alta'], [2, 'Média'], [3, 'Complementar']], '1'))),
    campo('Assuntos (um por linha)', ta),
  ], (v) => {
    const dados = { nome: v.nome.trim(), prioridade: Number(v.prioridade) };
    const id = materia ? (db.alterar('materias', materia.id, dados), materia.id)
      : db.inserir('materias', { ...dados, disciplina_id: disciplinaId, ordem: materiasDe(db, disciplinaId).length }).id;
    const novos = [...new Set(v.assuntos.split('\n').map((x) => x.trim()).filter(Boolean))];
    if (materia) for (const a of assuntosDe(db, id)) if (!novos.includes(a.nome)) db.excluir('assuntos', a.id);
    novos.forEach((s, i) => { if (!subs.includes(s)) db.inserir('assuntos', { materia_id: id, nome: s, ordem: i }); });
    confirmarGravacao(db);
  });
}
export async function excluirComConfirmacao(db, tabela, id, texto) {
  if (!await confirmar(texto)) return false;
  db.excluir(tabela, id);
  return confirmarGravacao(db, 'Excluído.');
}
export function baixar(nomeArq, conteudo, tipo) {
  const a = h('a', { href: URL.createObjectURL(new Blob([conteudo], { type: tipo })), download: nomeArq });
  document.body.append(a); a.click(); a.remove(); toast('Arquivo gerado.');
}
