import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { h, toast, modal, campo, confirmar } from './ui/dom.js';
import { Dados, TABELAS } from './data/sync.js';
import { baixar } from './ui/comum.js';
import { desenharPlano, fecharPeriodos } from './views/plano.js';
import { desenharRegistro, painelCronometro, sessaoAtiva } from './views/registro.js';
import { desenharQuestoes } from './views/questoes.js';
import { desenharRelatorios } from './views/relatorios.js';
import { fmtTempo, tempoDecorrido } from './domain/calc.js';

const ABAS = [['plano', '🗓', 'Plano de Estudos', desenharPlano], ['registro', '⏱', 'Registro de Estudos', desenharRegistro],
  ['questoes', '✔', 'Controle de Questões', desenharQuestoes], ['relatorios', '📊', 'Relatórios Analíticos', desenharRelatorios]];
const ESTADOS = { conectado: 'Conectado', desconectado: 'Sem conexão', sincronizando: 'Sincronizando…', sincronizado: 'Sincronizado', pendente: 'Alterações pendentes', erro: 'Erro de sincronização' };
const raiz = document.getElementById('app');
const lerLocal = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const url = SUPABASE_URL, chave = SUPABASE_KEY || lerLocal('ce:chave');
let db, quadro = false;

function telaChave() {
  const i = h('input', { required: true, placeholder: 'sb_publishable_… ou chave anon' });
  raiz.replaceChildren(h('main.centro', {}, h('form.card.form', { onsubmit: (e) => {
    e.preventDefault(); const v = i.value.trim();
    if (v.startsWith('sb_secret_') || papel(v) === 'service_role') return toast('Essa é uma chave SECRETA. Use somente a chave pública (publishable/anon).', 'erro');
    try { localStorage.setItem('ce:chave', v); } catch { return toast('O navegador bloqueou o armazenamento local.', 'erro'); }
    location.reload();
  } }, h('h1', {}, 'Controle de Estudos 2027'), h('p', {}, 'Falta a chave pública do Supabase (Project Settings → API Keys). Para não pedir em cada aparelho, grave-a em js/config.js.'),
  campo('Chave pública', i), h('button.primario', {}, 'Continuar'))));
}
const papel = (jwt) => { try { return JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role; } catch { return null; } };

function telaLogin(sb) {
  const email = h('input', { type: 'email', required: true, autocomplete: 'email' }), senha = h('input', { type: 'password', required: true, minlength: 8, autocomplete: 'current-password' });
  const msg = h('p.erro-form', { role: 'alert' });
  const ir = async (criar) => {
    if (!email.reportValidity() || !senha.reportValidity()) return;
    msg.textContent = '';
    const cred = { email: email.value, password: senha.value };
    const { data, error } = criar ? await sb.auth.signUp({ ...cred, options: { emailRedirectTo: location.origin + location.pathname } }) : await sb.auth.signInWithPassword(cred);
    if (error) msg.textContent = /Invalid login/i.test(error.message) ? 'E-mail ou senha incorretos.' : error.message;
    else if (criar && !data.session) msg.textContent = 'Conta criada. Confirme pelo link enviado ao seu e-mail e depois entre.';
  };
  raiz.replaceChildren(h('main.centro', {}, h('form.card.form', { onsubmit: (e) => { e.preventDefault(); ir(false); } }, h('h1', {}, 'Controle de Estudos 2027'),
    campo('E-mail', email), campo('Senha (mínimo 8 caracteres)', senha), msg, h('button.primario', {}, 'Entrar'), h('button', { type: 'button', onclick: () => ir(true) }, 'Criar conta'))));
}

const abaAtual = () => ABAS.find((a) => a[0] === location.hash.slice(1)) || ABAS[0];

function painelSync() {
  modal('Sincronização', h('div.pilha', {},
    h('p', {}, ESTADOS[db.estado()], ` · ${db.fila.length} pendente(s)`),
    db.erroLeitura ? h('p.alerta', {}, `Falha ao ler o banco: ${db.erroLeitura}. Confira se o script database/schema.sql foi executado.`) : null,
    db.falhas.length ? h('div', {}, h('h4', {}, 'Operações recusadas pelo banco'), h('ul', {}, db.falhas.map((f) => h('li', {}, `${f.tabela}: ${f.erro}`))),
      h('div.acoes', {}, h('button', { onclick: (e) => { db.repetirFalhas(); e.target.closest('dialog').close(); } }, 'Tentar novamente'),
        h('button.perigo', { onclick: async (e) => { const d = e.target.closest('dialog'); if (await confirmar('Descartar as alterações recusadas?', 'Descartar')) { db.descartarFalhas(); d.close(); } } }, 'Descartar'))) : null,
    db.conflitos.map((c, i) => h('div.alerta', {}, h('p', {}, `Conflito em ${c.tabela}: o registro foi alterado em outro aparelho.`),
      h('p', {}, 'Sua versão: ' + resumo(c.dados)), h('p', {}, 'Versão do banco: ' + resumo(Object.fromEntries(Object.keys(c.dados).map((k) => [k, c.servidor[k]])))),
      h('div.acoes', {}, h('button', { onclick: (e) => { db.resolverConflito(i, false); e.target.closest('dialog').close(); } }, 'Manter a do banco'),
        h('button.primario', { onclick: (e) => { db.resolverConflito(i, true); e.target.closest('dialog').close(); } }, 'Aplicar a minha')))),
    h('div.acoes', {}, h('button', { onclick: () => db.enviar().then(() => db.carregar()) }, 'Sincronizar agora'),
      h('button', { onclick: () => baixar(`backup-estudos-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(Object.fromEntries(TABELAS.map((n) => [n, db.todos(n)])), null, 1), 'application/json') }, 'Baixar backup (JSON)'))));
}
const resumo = (o) => Object.entries(o).filter(([k]) => k !== 'id').map(([k, v]) => `${k} = ${v ?? 'vazio'}`).join('; ');

function desenhar() {
  const [id, , titulo, ver] = abaAtual();
  const main = document.getElementById('conteudo');
  if (!main) return;
  // preserva foco, cursor, painéis abertos e rolagem entre atualizações
  const ativo = document.activeElement, foco = ativo?.dataset?.foco, sel = foco && ativo.selectionStart;
  const abertos = new Set([...main.querySelectorAll('details[data-chave][open]')].map((d) => d.dataset.chave)), y = window.scrollY;
  const vista = db.carregado || db.vivos('disciplinas').length ? ver(db, desenhar)
    : h('div.vazio', {}, h('p', {}, db.erroLeitura ? 'Não foi possível ler o banco de dados. Toque no indicador de sincronização para detalhes.' : db.online ? 'Carregando seus dados…' : 'Sem conexão. Os dados aparecerão quando a internet voltar.'));
  main.replaceChildren(h('h1', {}, titulo), vista);
  for (const d of main.querySelectorAll('details[data-chave]')) if (abertos.has(d.dataset.chave)) d.open = true;
  if (foco) { const e = main.querySelector(`[data-foco="${CSS.escape(foco)}"]`); if (e) { e.focus(); try { if (sel != null) e.setSelectionRange(sel, sel); } catch { /* campos sem cursor */ } } }
  window.scrollTo(0, y);
  for (const a of document.querySelectorAll('.menu a')) a.classList.toggle('ativa', a.hash === `#${id}`);
  const est = db.estado(), ind = document.getElementById('sync');
  ind.className = `sync ${est}`; ind.textContent = ESTADOS[est] + (db.fila.length ? ` (${db.fila.length})` : '');
  document.getElementById('cron').replaceChildren(...[painelCronometro(db)].filter(Boolean));
}
const agendar = () => { if (!quadro) { quadro = true; setTimeout(() => { quadro = false; desenhar(); }, 30); } };

function montar(sb, user) {
  raiz.replaceChildren(h('aside', {}, h('div.marca', {}, 'Controle de Estudos', h('b', {}, '2027')),
    h('nav.menu', {}, ABAS.map(([id, ic, t]) => h('a', { href: `#${id}` }, h('span', {}, ic), h('em', {}, t)))),
    h('div.rodape', {}, h('button', { id: 'sync', class: 'sync', onclick: painelSync }), h('small', {}, user.email),
      h('button.link', { onclick: async () => {
        if (db.fila.length && !await confirmar('Há alterações ainda não enviadas. Elas ficam guardadas neste aparelho até você entrar de novo.', 'Sair mesmo assim')) return;
        try { localStorage.removeItem(`ce:${user.id}:cache`); } catch { /* sem armazenamento */ }
        await sb.auth.signOut(); location.reload();
      } }, 'Sair'))),
  h('div.corpo', {}, h('div', { id: 'cron' }), h('main', { id: 'conteudo' })));
  db = new Dados(sb, user.id);
  db.aoMudar(agendar);
  const sincronizar = async () => { await db.enviar(); await db.carregar(); if (db.carregado && db.online && !db.fila.length) await fecharPeriodos(db); };
  addEventListener('hashchange', desenhar);
  addEventListener('online', () => { db.online = true; sincronizar(); });
  addEventListener('offline', () => { db.online = false; db.avisar(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
  setInterval(() => { if (db.fila.length || !db.online) sincronizar(); }, 20000);
  setInterval(() => { const s = sessaoAtiva(db), r = document.getElementById('relogio'); if (s && r) r.textContent = fmtTempo(tempoDecorrido(s)); }, 1000);
  desenhar(); db.assinar(); sincronizar();
}

async function iniciar() {
  if (!chave) return telaChave();
  const sb = window.supabase.createClient(url, chave);
  const { data } = await sb.auth.getSession();
  let usuario = data.session?.user;
  if (usuario) montar(sb, usuario); else telaLogin(sb);
  sb.auth.onAuthStateChange((evento, sessao) => {
    if (evento === 'SIGNED_IN' && !usuario) { usuario = sessao.user; setTimeout(() => montar(sb, usuario), 0); }
    if (evento === 'SIGNED_OUT' && usuario) location.reload();
  });
}
iniciar().catch((e) => { raiz.replaceChildren(h('main.centro', {}, h('div.card', {}, h('h1', {}, 'Não foi possível iniciar'), h('p', {}, e.message), h('button', { onclick: () => location.reload() }, 'Tentar novamente')))); });
