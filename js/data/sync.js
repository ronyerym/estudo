// Fila de gravação (outbox) + cache local. O Supabase é a fonte de verdade.
export const TABELAS = ['areas', 'bancas', 'disciplinas', 'disciplina_areas', 'materias', 'assuntos', 'planejamentos', 'sessoes_cronometro',
  'atividades', 'questoes', 'totais_questoes', 'configuracoes', 'relatorios'];
const FIXAS = new Set(['areas', 'bancas']);
const META = new Set(['versao', 'criado_em', 'atualizado_em', 'user_id']);
const uuid = () => crypto.randomUUID();
const ehRede = (e, status) => status === 0 || /fetch|network|load failed|timeout|abort/i.test(e?.message || '') || status >= 500 || status === 401 || status === 429;
const iguais = (a, b) => (a ?? null) === (b ?? null) || JSON.stringify(a) === JSON.stringify(b)
  || (typeof a === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && Date.parse(a) === Date.parse(b));

export class Dados {
  constructor(sb, userId, storage = globalThis.localStorage) {
    this.sb = sb; this.uid = userId; this.storage = storage;
    this.t = Object.fromEntries(TABELAS.map((n) => [n, new Map()]));
    this.fila = []; this.falhas = []; this.conflitos = []; this.ouvintes = new Set();
    this.online = globalThis.navigator?.onLine ?? true; this.ocupado = false; this.carregado = false; this.erroLeitura = null;
    const c = this.ler('cache');
    if (c) for (const [n, linhas] of Object.entries(c)) if (this.t[n]) linhas.forEach((r) => this.t[n].set(r.id, r));
    this.fila = this.ler('fila') || []; this.falhas = this.ler('falhas') || []; this.conflitos = this.ler('conflitos') || [];
  }
  ler(k) { try { return JSON.parse(this.storage.getItem(`ce:${this.uid}:${k}`)); } catch { return null; } }
  gravar(k, v) { try { this.storage.setItem(`ce:${this.uid}:${k}`, JSON.stringify(v)); return true; } catch { return false; } }
  persistirFila() { this.gravar('fila', this.fila); this.gravar('falhas', this.falhas); this.gravar('conflitos', this.conflitos); }
  persistirCache() { clearTimeout(this._tc); this._tc = setTimeout(() => this.gravar('cache', Object.fromEntries(TABELAS.map((n) => [n, [...this.t[n].values()]]))), 300); }
  aoMudar(f) { this.ouvintes.add(f); return () => this.ouvintes.delete(f); }
  avisar() { this.persistirCache(); this.ouvintes.forEach((f) => f()); }

  estado() {
    if (this.falhas.length || this.conflitos.length || this.erroLeitura) return 'erro';
    if (!this.online) return this.fila.length ? 'pendente' : 'desconectado';
    if (this.ocupado) return 'sincronizando';
    if (this.fila.length) return 'pendente';
    return this.carregado ? 'sincronizado' : 'conectado';
  }
  pendente(id) { return this.fila.some((o) => o.id === id); }

  // ---- leitura ----
  todos(n) { return [...this.t[n].values()]; }
  vivos(n) { return this.todos(n).filter((r) => !r.excluido_em); }
  um(n, id) { return this.t[n].get(id); }

  async carregar() {
    this.ocupado = true; this.avisar();
    try {
      const resultados = await Promise.all(TABELAS.map(async (n) => {
        const linhas = [];
        for (let de = 0; ; de += 1000) {
          const { data, error, status } = await this.sb.from(n).select('*').order('id').range(de, de + 999);
          if (error) throw Object.assign(new Error(error.message), { status });
          linhas.push(...data); if (data.length < 1000) break;
        }
        return [n, linhas];
      }));
      for (const [n, linhas] of resultados) {
        const novo = new Map(linhas.map((r) => [r.id, r]));
        // mantém a versão local do que ainda não foi enviado
        for (const o of this.fila) if (o.tabela === n && this.t[n].has(o.id)) novo.set(o.id, this.t[n].get(o.id));
        this.t[n] = novo;
      }
      this.carregado = true; this.erroLeitura = null; this.online = true;
    } catch (e) {
      if (ehRede(e, e.status)) this.online = false; else this.erroLeitura = e.message;
    } finally { this.ocupado = false; this.avisar(); }
  }

  receber(tabela, linha) { // Realtime
    if (!this.t[tabela] || !linha?.id || this.pendente(linha.id)) return;
    const atual = this.t[tabela].get(linha.id);
    if (atual && atual.versao > linha.versao) return;
    this.t[tabela].set(linha.id, linha); this.avisar();
  }

  // ---- escrita ----
  inserir(tabela, dados) {
    const linha = { id: dados.id || uuid(), versao: 1, excluido_em: null, criado_em: new Date().toISOString(), ...dados };
    linha.id ||= uuid();
    this.t[tabela].set(linha.id, linha);
    const envio = { ...dados, id: linha.id };
    this.enfileirar({ tipo: 'inserir', tabela, id: linha.id, dados: envio });
    return linha;
  }
  alterar(tabela, id, mudancas) {
    const atual = this.t[tabela].get(id); if (!atual) return;
    const antes = Object.fromEntries(Object.keys(mudancas).map((k) => [k, atual[k] ?? null]));
    this.t[tabela].set(id, { ...atual, ...mudancas });
    // junta com uma operação ainda não enviada do mesmo registro
    const op = this.fila.find((o, i) => o.id === id && o.tabela === tabela && o.tipo !== 'rpc' && !(i === 0 && this.enviando));
    if (op) { Object.assign(op.dados, mudancas); if (op.antes) for (const k in antes) if (!(k in op.antes)) op.antes[k] = antes[k]; this.persistirFila(); this.avisar(); this.enviar(); return this.um(tabela, id); }
    this.enfileirar({ tipo: 'alterar', tabela, id, dados: { ...mudancas }, base: atual.versao, antes });
    return this.um(tabela, id);
  }
  excluir(tabela, id) { return this.alterar(tabela, id, { excluido_em: new Date().toISOString() }); }
  salvar(tabela, id, dados) { // cria ou atualiza com id determinístico
    return this.um(tabela, id) ? this.alterar(tabela, id, { ...dados, excluido_em: null }) : this.inserir(tabela, { ...dados, id });
  }

  cronometro(acao, sessaoId, extra = {}) {
    const em = new Date().toISOString(), s = this.t.sessoes_cronometro.get(sessaoId);
    if (acao === 'iniciar') this.t.sessoes_cronometro.set(sessaoId, { id: sessaoId, status: 'rodando', iniciado_em: em, pausado_ms: 0, versao: 1, ...extra });
    else if (s) {
      const n = { ...s };
      if (acao === 'pausar') Object.assign(n, { status: 'pausado', pausado_em: em });
      if (acao === 'retomar') Object.assign(n, { status: 'rodando', pausado_em: null, pausado_ms: Number(s.pausado_ms) + (Date.parse(em) - Date.parse(s.pausado_em)) });
      if (acao === 'cancelar') Object.assign(n, { status: 'cancelado', encerrado_em: em });
      if (acao === 'concluir') Object.assign(n, { status: 'concluido', encerrado_em: s.status === 'pausado' ? s.pausado_em : em });
      this.t.sessoes_cronometro.set(sessaoId, n);
    }
    this.enfileirar({ tipo: 'rpc', tabela: 'sessoes_cronometro', id: sessaoId, acao, em, dados: extra });
  }

  enfileirar(op) { this.fila.push({ op: uuid(), ...op }); this.persistirFila(); this.avisar(); this.enviar(); }

  // Resolve quando a fila atual tiver sido processada; true = tudo confirmado no banco.
  enviar() {
    if (!this._envio) this._envio = this._processar().finally(() => { this._envio = null; });
    return this._envio;
  }
  async _processar() {
    await null;
    const falhasAntes = this.falhas.length, conflitosAntes = this.conflitos.length;
    while (this.fila.length) {
      const op = this.fila[0];
      this.ocupado = true; this.enviando = true; this.avisar();
      let r;
      try { r = await this.executar(op); } catch (e) { r = { error: e, status: 0 }; }
      this.enviando = false;
      if (r.error && ehRede(r.error, r.status)) { this.online = false; break; }
      this.online = true;
      this.fila.shift();
      if (r.error) {
        this.falhas.push({ ...op, erro: traduzir(r.error) });
        await this.reverter(op);
      } else if (r.conflito) {
        this.conflitos.push({ ...op, servidor: r.conflito });
        this.t[op.tabela].set(op.id, r.conflito);
      }
      this.persistirFila();
    }
    this.ocupado = false; this.avisar();
    return !this.fila.length && this.falhas.length === falhasAntes && this.conflitos.length === conflitosAntes;
  }

  buscar(tabela, id) { return this.sb.from(tabela).select('*').eq('id', id).maybeSingle(); }
  aceitar(tabela, linha) {
    // preserva alterações locais ainda na fila e atualiza a versão-base delas
    const proximas = this.fila.slice(1).filter((o) => o.id === linha.id && o.tabela === tabela);
    let local = linha;
    for (const o of proximas) { if (o.tipo === 'alterar') { o.base = linha.versao; local = { ...local, ...o.dados }; } }
    this.t[tabela].set(linha.id, local);
  }

  async executar(op) {
    if (op.tipo === 'rpc') {
      const recente = Date.now() - Date.parse(op.em) < 5000; // online: usa o relógio do banco
      const r = await this.sb.rpc('cronometro_acao', { p_sessao: op.id, p_acao: op.acao, p_em: recente ? null : op.em,
        p_disciplina: op.dados.disciplina_id ?? null, p_materia: op.dados.materia_id ?? null });
      if (r.error) return r;
      this.aceitar('sessoes_cronometro', Array.isArray(r.data) ? r.data[0] : r.data);
      if (op.acao === 'concluir') {
        const a = await this.buscar('atividades', op.id);
        if (a.data) this.t.atividades.set(a.data.id, a.data);
      }
      return {};
    }
    if (op.tipo === 'inserir') {
      const r = await this.sb.from(op.tabela).upsert(op.dados, { onConflict: 'id', ignoreDuplicates: true }).select();
      if (r.error) return r;
      if (r.data?.length) { this.aceitar(op.tabela, r.data[0]); return {}; }
      const s = await this.buscar(op.tabela, op.id); // já existia: reenvio ou criação em outro aparelho
      if (s.error) return s;
      const diverge = Object.entries(op.dados).some(([k, v]) => !META.has(k) && !iguais(v, s.data[k]));
      if (diverge) return { conflito: s.data };
      this.aceitar(op.tabela, s.data); return {};
    }
    const r = await this.sb.from(op.tabela).update(op.dados).eq('id', op.id).eq('versao', op.base).select();
    if (r.error) return r;
    if (r.data.length) { this.aceitar(op.tabela, r.data[0]); return {}; }
    const s = await this.buscar(op.tabela, op.id);
    if (s.error) return s;
    if (!s.data) return { error: { message: 'Registro não existe mais no banco' } };
    if (Object.entries(op.dados).every(([k, v]) => iguais(v, s.data[k]))) { this.aceitar(op.tabela, s.data); return {}; }
    // outra coluna mudou, mas não as que estamos alterando: aplica sobre a versão nova
    if (op.antes && Object.keys(op.dados).every((k) => iguais(op.antes[k] ?? null, s.data[k]))) { op.base = s.data.versao; return this.executar(op); }
    return { conflito: s.data };
  }

  async reverter(op) {
    if (FIXAS.has(op.tabela)) return;
    try {
      const s = await this.buscar(op.tabela, op.id);
      if (s.data) this.t[op.tabela].set(op.id, s.data); else if (!s.error) this.t[op.tabela].delete(op.id);
    } catch { /* fica o cache até a próxima carga */ }
  }

  repetirFalhas() {
    for (const f of this.falhas.splice(0)) {
      const { erro, ...op } = f;
      if (op.tipo !== 'rpc') this.t[op.tabela].set(op.id, { versao: 1, ...this.um(op.tabela, op.id), id: op.id, ...op.dados });
      this.fila.push(op);
    }
    this.erroLeitura = null; this.persistirFila(); return this.enviar();
  }
  descartarFalhas() { this.falhas = []; this.erroLeitura = null; this.persistirFila(); this.avisar(); }
  resolverConflito(i, manterMinha) {
    const [c] = this.conflitos.splice(i, 1); this.persistirFila();
    if (manterMinha) this.alterar(c.tabela, c.id, Object.fromEntries(Object.entries(c.dados).filter(([k]) => k !== 'id' && !META.has(k))));
    this.avisar();
  }

  assinar() {
    const canal = this.sb.channel('ce-tudo');
    for (const n of TABELAS.filter((x) => !FIXAS.has(x))) {
      canal.on('postgres_changes', { event: '*', schema: 'public', table: n }, (p) => this.receber(n, p.new));
    }
    canal.subscribe((s) => { if (s === 'SUBSCRIBED') { this.online = true; this.avisar(); } });
    return canal;
  }
}
function traduzir(e) {
  if (e.code === '23505') return 'Registro duplicado: já existe um igual no banco.';
  if (e.code === '23514') return /domingo/.test(e.message) ? 'Domingo aceita apenas simulado, redação, correção e análise.' : 'Valor fora do permitido.';
  if (e.code === '42501') return 'Sem permissão para esta operação.';
  return e.message || 'Erro desconhecido';
}
// UUID determinístico: dois aparelhos criando o "mesmo" registro geram o mesmo id.
export async function idDe(texto) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto))).slice(0, 16);
  h[6] = (h[6] & 15) | 0x50; h[8] = (h[8] & 63) | 0x80;
  const x = [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
