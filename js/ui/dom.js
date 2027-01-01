// Utilitários de interface. Todo texto entra como nó de texto (sem innerHTML).
const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, props = {}, ...filhos) {
  const [nome, ...classes] = tag.split('.');
  const svg = /^(svg|g|rect|circle|path|line|polyline|text|title)$/.test(nome);
  const el = svg ? document.createElementNS(SVG, nome) : document.createElement(nome || 'div');
  if (classes.length) el.setAttribute('class', classes.join(' '));
  let valor;
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') valor = v;
    else if (k === 'checked' || k === 'selected' || k === 'open') el[k] = true;
    else if (k === 'class') el.setAttribute('class', `${el.getAttribute('class') || ''} ${v}`.trim());
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...filhos.flat(Infinity).filter((f) => f != null && f !== false).map((f) => f.nodeType ? f : document.createTextNode(String(f))));
  if (valor !== undefined) el.value = valor; // depois dos <option>
  return el;
}
export const vazio = (texto, acao) => h('div.vazio', {}, h('p', {}, texto), acao);
export const card = (rotulo, valor, detalhe) => h('div.card.kpi', {}, h('span.rotulo', {}, rotulo), h('strong', {}, valor), detalhe ? h('small', {}, detalhe) : null);
export const opcoes = (lista, rotulo, primeiro) => [primeiro != null ? h('option', { value: '' }, primeiro) : null,
  ...lista.map((x) => h('option', { value: x.id ?? x[0] }, x[rotulo] ?? x.nome ?? x[1]))];

export function toast(msg, tipo = 'ok') {
  const t = h(`div.toast.${tipo}`, {}, msg);
  document.getElementById('toasts').append(t);
  setTimeout(() => t.remove(), tipo === 'ok' ? 3000 : 7000);
}
// Só anuncia "salvo" depois que o banco confirmou.
export async function confirmarGravacao(dados, msg = 'Salvo no banco.') {
  const ok = await dados.enviar();
  if (ok) toast(msg);
  else if (dados.fila.length) toast('Sem conexão: alteração guardada neste aparelho e ainda NÃO enviada ao banco.', 'aviso');
  else toast('Não foi possível gravar. Veja o indicador de sincronização.', 'erro');
  return ok;
}

export function modal(titulo, corpo, { aoFechar } = {}) {
  const d = h('dialog.modal', {}, h('div.modal-topo', {}, h('h3', {}, titulo),
    h('button.icone', { type: 'button', 'aria-label': 'Fechar', onclick: () => d.close() }, '✕')), corpo);
  d.addEventListener('close', () => { d.remove(); aoFechar?.(); });
  document.body.append(d); d.showModal();
  return d;
}
export function confirmar(texto, acao = 'Excluir') {
  return new Promise((res) => {
    let r = false;
    const d = modal('Confirmação', h('div', {}, h('p', {}, texto), h('div.acoes', {},
      h('button', { type: 'button', onclick: () => d.close() }, 'Cancelar'),
      h('button.perigo', { type: 'button', onclick: () => { r = true; d.close(); } }, acao))), { aoFechar: () => res(r) });
  });
}
export function campo(rotulo, entrada) { return h('label.campo', {}, h('span', {}, rotulo), entrada); }
export const valores = (form) => Object.fromEntries(new FormData(form).entries());
export function formulario(titulo, campos, aoSalvar, rotulo = 'Salvar') {
  const erro = h('p.erro-form', { role: 'alert' });
  const f = h('form.form', { onsubmit: async (e) => {
    e.preventDefault(); erro.textContent = '';
    const r = await aoSalvar(valores(f), f);
    if (typeof r === 'string') erro.textContent = r; else d.close();
  } }, campos, erro, h('div.acoes', {}, h('button', { type: 'button', onclick: () => d.close() }, 'Cancelar'), h('button.primario', {}, rotulo)));
  const d = modal(titulo, f);
  return d;
}
export const barra = (valor, cor) => h('div.barra', { role: 'progressbar', 'aria-valuenow': Math.round(valor), 'aria-valuemax': 100 },
  h('i', { style: `width:${Math.min(100, valor)}%;${cor ? `background:${cor};` : ''}` }));
export const subabas = (itens, ativa, aoEscolher) => h('div.subabas', {}, itens.map(([id, rotulo]) =>
  h('button', { class: id === ativa ? 'ativa' : null, onclick: () => aoEscolher(id) }, rotulo)));
