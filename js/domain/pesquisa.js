// Base do plano sugerido (consulta em 01/01/2027). Somente levantamentos de terceiros e documentos oficiais.
export const FONTES = [
  { titulo: 'Cebraspe — Edital PRF nº 5/2021 (reabertura)', url: 'https://cdn.cebraspe.org.br/concursos/PRF_21/arquivos/ED_5_PRF_2021_REABERTURA.PDF' },
  { titulo: 'Estratégia — Prova PRF 2021: blocos e disciplinas', url: 'https://www.estrategiaconcursos.com.br/blog/prova-prf-2021/amp/' },
  { titulo: 'Cebraspe — Edital TCU/AUFC 2025 (Auditoria de TI)', url: 'https://cdn.cebraspe.org.br/concursos/tcu_25_aufc/arquivos/54AC3A8B24B3C372E1D0A32A13C3F12652FA21481E5D9AF036EB00FFFD3C9CD7.html' },
  { titulo: 'Gran — Comparativo FGV, Cebraspe e FCC 2020–2025', url: 'https://blog.grancursosonline.com.br/analise-comparativa-das-bancas-fgv-cebraspe-e-fcc-2020-2025/' },
  { titulo: 'Gran — O que estudar sobre Controle Externo (TCU)', url: 'https://blog.grancursosonline.com.br/?p=79871104' },
  { titulo: 'Estratégia — Análise da cobrança Cebraspe', url: 'https://www.estrategiaconcursos.com.br/blog/cobranca-cespe-analise-completa-da-banca-e-estrategias-de-prova/amp/' },
  { titulo: 'Estratégia — Português: temas mais quentes', url: 'https://www.estrategiaconcursos.com.br/blog/portugues-conteudos-mais-quentes-v2/' },
  { titulo: 'Estratégia — Português por banca (FCC, Cebraspe, FGV)', url: 'https://www.estrategiaconcursos.com.br/blog/portugues-para-concursos/amp/' },
  { titulo: 'QConcursos — Prova FGV CGE-SP 2025, Auditor (TI)', url: 'https://www.qconcursos.com/questoes-de-concursos/provas/fgv-2025-cge-sp-auditor-estadual-de-controle-tecnologia-da-informacao-tarde' },
  { titulo: 'Estratégia — TI: temas da FGV para a área de controle (TCU)', url: 'https://www.estrategiaconcursos.com.br/blog/?p=1095718' },
];
const Q = 'Quantitativa (terceiros)', T = 'Tendência qualitativa';
export const EVIDENCIAS = [
  { disciplina: 'Português', tipo: T, fontes: [6, 7, 1], texto: 'Presente nas três áreas. Cebraspe: interpretação, coesão e reescrita. FCC: mais concordância e vozes verbais. FGV: mais morfologia e linguagem.' },
  { disciplina: 'Raciocínio Lógico e Matemática', tipo: Q, fontes: [5], texto: 'Ranking Cebraspe (recorte e período não detalhados): tabela-verdade 22,47%, equivalências 20,97%, argumentos 12,73%.' },
  { disciplina: 'Controle Externo', tipo: Q, fontes: [4], texto: 'Cebraspe: tipos e formas de controle 23%, Tribunais de Contas 18%, controle administrativo 17%, interno e externo 14%, controle pelos TCs 9%.' },
  { disciplina: 'Auditoria Governamental', tipo: Q, fontes: [3], texto: 'Média FGV/FCC/Cebraspe: interna × externa 18%, controle interno 16%, relatórios e pareceres 14%, papéis de trabalho 11%, riscos 9%. Método não detalhado.' },
  { disciplina: 'Contabilidade Pública', tipo: Q, fontes: [3], texto: 'Somente Cebraspe: demonstrações 28%, receitas e despesas 22%, MCASP 18%, Lei 4.320 15%, PCASP 12%. Método não detalhado.' },
  { disciplina: 'Direito Administrativo', tipo: Q, fontes: [5], texto: 'Cebraspe, área de tribunais: responsabilidade civil 7,17%, improbidade 4,93% — cobrança pulverizada. FGV e FCC: sem dado quantitativo.' },
  { disciplina: 'Direito Constitucional', tipo: Q, fontes: [5], texto: 'Cebraspe, área de tribunais: art. 5º 8,68%, arts. 37–38 7,55%. FGV e FCC: sem dado quantitativo.' },
  { disciplina: 'AFO', tipo: T, fontes: [3], texto: 'FGV e FCC priorizam Lei 4.320/1964 e LRF.' },
  { disciplina: 'Segurança da Informação e Banco de Dados', tipo: 'Uma prova (não é frequência histórica)', fontes: [8, 9], texto: 'FGV CGE-SP 2025: Segurança 18 e Banco de Dados 14 de 60 questões. No TCU 2022 (FGV), bancos relacionais e exploração de dados se destacaram.' },
  { disciplina: 'Demais TI (Eng. de Software, Redes, Governança)', tipo: T, fontes: [2, 9], texto: 'Incluídas por constarem dos conteúdos de TI; sem frequência apurada.' },
  { disciplina: 'Conteúdo policial (PRF)', tipo: Q, fontes: [0, 1], texto: 'Prova 2021 (Cebraspe): 120 itens em blocos de 55, 30 (trânsito) e 35. Priorizados Português, RLM, Informática, Direitos Administrativo e Constitucional e Ética. CTB, Física e outras específicas ficam fora da grade por pouco aproveitamento em Controle e TI (podem ser adicionadas).' },
];
