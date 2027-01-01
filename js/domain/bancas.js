// Perfil das bancas a partir da coluna "Dica". O texto original nunca é alterado.
import { desempenho, agrupar, pct } from './calc.js';
export const MINIMO = 30; // respondidas por banca para falar em padrão
const PADROES = [
  ['Literalidade de lei ou norma', /\b(art\.?|artigo|lei|literal|inciso|decreto|súmula|norma)/i],
  ['Exceções e ressalvas', /\b(exce[çt]|salvo|ressalva|exceto)/i],
  ['Termos absolutos e trocas (pegadinhas)', /\b(sempre|nunca|apenas|somente|troc|pegadinha|invert|generaliz)/i],
  ['Prazos, números e percentuais', /\b(prazo|dias|meses|anos|percentual|limite)|\d+\s*%/i],
  ['Competências e atribuições', /\b(compet[êe]ncia|atribui[çc]|compete)/i],
  ['Conceitos e classificações', /\b(conceito|defini[çc]|classific|difere|diferen[çc]a)/i],
  ['Jurisprudência', /\b(stf|stj|tcu|jurisprud)/i],
  ['Cálculo e aplicação prática', /\b(c[áa]lcul|f[óo]rmula|caso|situa[çc][ãa]o)/i],
];
const VAZIAS = new Set('a o as os de da do das dos e em no na nos nas um uma para por com sem que se ao à às aos é são ser não mais ou como já pode quando entre sobre deve banca questão item dica'.split(' '));
export function perfil(questoes) {
  const termos = new Map();
  for (const q of questoes) {
    const vistos = new Set(`${q.dica || ''}`.toLowerCase().match(/\p{L}{3,}/gu) || []);
    for (const t of vistos) if (!VAZIAS.has(t)) termos.set(t, (termos.get(t) || 0) + 1);
  }
  const comDica = questoes.filter((q) => q.dica?.trim());
  return {
    ...desempenho(questoes), comDica: comDica.length,
    suficiente: desempenho(questoes).respondidas >= MINIMO,
    padroes: PADROES.map(([nome, re]) => { const l = comDica.filter((q) => re.test(q.dica)); return { nome, n: l.length, pct: pct(l.length, comDica.length), ...{ erro: desempenho(l).pctErro }, exemplos: l.slice(0, 3).map((q) => q.dica) }; })
      .filter((p) => p.n).sort((a, b) => b.n - a.n),
    assuntos: [...agrupar(questoes.filter((q) => q.assunto?.trim()), (q) => q.assunto.trim().toLowerCase())]
      .map(([, l]) => ({ nome: l[0].assunto.trim(), n: l.length, ...desempenho(l), dicas: l.map((q) => q.dica).filter(Boolean) }))
      .sort((a, b) => b.n - a.n),
    termos: [...termos].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 15),
  };
}
