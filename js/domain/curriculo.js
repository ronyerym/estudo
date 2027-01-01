// Plano sugerido. Base e limitações em docs/PESQUISA.md. Tudo é editável pelo usuário.
// Matérias em ordem de prioridade; após ":" vêm os assuntos, separados por ";".
export const DISCIPLINAS = [
  { nome: 'Português', cor: '#c2410c', areas: ['controle', 'ti', 'prf'], materias: [
    'Compreensão e interpretação de textos: tipos e gêneros; inferências', 'Coesão e reescrita de frases: conectores; substituição e equivalência',
    'Sintaxe do período: coordenação; subordinação', 'Pontuação: vírgula; ponto e vírgula', 'Concordância verbal e nominal',
    'Regência e crase', 'Morfologia e classes de palavras: verbos e vozes; pronomes', 'Semântica e ortografia oficial'] },
  { nome: 'Raciocínio Lógico e Matemática', cor: '#7c3aed', areas: ['controle', 'ti', 'prf'], materias: [
    'Proposições e tabela-verdade', 'Equivalências e negações', 'Argumentação e diagramas lógicos', 'Análise combinatória e probabilidade',
    'Estatística descritiva', 'Funções, equações e sequências', 'Porcentagem, razão e proporção'] },
  { nome: 'Direito Administrativo', cor: '#1d4ed8', areas: ['controle', 'ti', 'prf'], materias: [
    'Licitações e contratos (Lei 14.133/2021): modalidades; contratação direta; contratos', 'Atos administrativos: atributos; anulação e revogação',
    'Agentes públicos e Lei 8.112/1990', 'Responsabilidade civil do Estado', 'Improbidade administrativa (Lei 8.429/1992)',
    'Organização administrativa: direta; indireta', 'Poderes administrativos', 'Controle da administração pública'] },
  { nome: 'Direito Constitucional', cor: '#0f766e', areas: ['controle', 'ti', 'prf'], materias: [
    'Direitos e deveres individuais e coletivos (art. 5º)', 'Administração pública (arts. 37 a 41)', 'Poder Legislativo e fiscalização (arts. 44 a 75)',
    'Organização do Estado', 'Poder Executivo e Poder Judiciário', 'Controle de constitucionalidade', 'Princípios fundamentais e segurança pública'] },
  { nome: 'Controle Externo', cor: '#9f1239', areas: ['controle'], materias: [
    'Tipos e formas de controle', 'Tribunais de Contas: competências (art. 71); composição', 'Controle administrativo', 'Controle interno e externo',
    'Julgamento de contas, sanções e recursos', 'Instrumentos de fiscalização'] },
  { nome: 'Administração Financeira e Orçamentária', cor: '#a16207', areas: ['controle'], materias: [
    'Instrumentos de planejamento: PPA; LDO; LOA', 'Princípios orçamentários', 'Receita pública: classificações; estágios',
    'Despesa pública: classificações; estágios', 'Lei de Responsabilidade Fiscal', 'Lei 4.320/1964 e créditos adicionais'] },
  { nome: 'Auditoria Governamental', cor: '#4d7c0f', areas: ['controle', 'ti'], materias: [
    'Auditoria interna e externa', 'Controle interno e COSO', 'Relatórios e pareceres', 'Papéis de trabalho e evidências',
    'Avaliação de riscos e materialidade', 'Procedimentos e testes de auditoria'] },
  { nome: 'Contabilidade Pública', cor: '#0369a1', areas: ['controle'], materias: [
    'Demonstrações contábeis do setor público', 'Receitas e despesas sob o enfoque patrimonial', 'MCASP', 'PCASP', 'Patrimônio público e variações patrimoniais'] },
  { nome: 'Segurança da Informação', cor: '#b91c1c', areas: ['ti', 'prf'], materias: [
    'Ataques, ameaças e malware', 'Controles de segurança: firewall; IDS/IPS; antivírus', 'Criptografia e certificação digital', 'Gestão de riscos e ISO 27001/27002',
    'Controle de acesso e autenticação', 'LGPD e privacidade'] },
  { nome: 'Banco de Dados e Análise de Dados', cor: '#4338ca', areas: ['ti', 'controle'], materias: [
    'Modelagem relacional e normalização', 'SQL', 'SGBD: transações e concorrência', 'Data warehouse, OLAP e BI', 'Ciência de dados e aprendizado de máquina', 'NoSQL e big data'] },
  { nome: 'Engenharia de Software', cor: '#be185d', areas: ['ti'], materias: [
    'Requisitos e UML', 'Metodologias ágeis', 'Arquitetura, APIs e microsserviços', 'Programação e estruturas de dados', 'Testes, qualidade e DevOps'] },
  { nome: 'Redes, Infraestrutura e Informática', cor: '#155e75', areas: ['ti', 'prf'], materias: [
    'Redes: modelo OSI e TCP/IP', 'Internet, protocolos e navegadores', 'Sistemas operacionais: Windows; Linux', 'Computação em nuvem', 'Planilhas e ferramentas de escritório'] },
  { nome: 'Governança e Gestão de TI', cor: '#475569', areas: ['ti', 'controle'], materias: [
    'COBIT', 'ITIL', 'Contratações de TI', 'Gestão de projetos (PMBOK)', 'Processos de negócio (BPM)'] },
  { nome: 'Ética no Serviço Público', cor: '#57534e', areas: ['prf', 'controle'], materias: ['Ética e moral', 'Decreto 1.171/1994'] },
];
const P = 'Português', R = 'Raciocínio Lógico e Matemática', ADM = 'Direito Administrativo', CON = 'Direito Constitucional',
  CE = 'Controle Externo', AFO = 'Administração Financeira e Orçamentária', AUD = 'Auditoria Governamental', CP = 'Contabilidade Pública',
  SEG = 'Segurança da Informação', BD = 'Banco de Dados e Análise de Dados', ES = 'Engenharia de Software', RED = 'Redes, Infraestrutura e Informática',
  GOV = 'Governança e Gestão de TI', ET = 'Ética no Serviço Público';
// Segunda a sábado: [disciplina, minutos]. 3h, 3h, 3h, 6h, 3h, 6h.
export const GRADE = [
  [[P, 60], [ADM, 60], [SEG, 60]],
  [[P, 60], [CON, 60], [BD, 60]],
  [[R, 60], [CE, 90], [ET, 30]],
  [[P, 60], [AFO, 90], [AUD, 90], [ADM, 90], [ES, 30]],
  [[P, 60], [CP, 90], [ES, 30]],
  [[P, 60], [R, 60], [CON, 60], [RED, 60], [GOV, 60], [SEG, 30], [BD, 30]],
];
export const DOMINGO = [['simulado', 180], ['redacao', 90], ['correcao', 60], ['analise', 30]];
export const TIPOS = { estudo: 'Estudo', simulado: 'Simulado', redacao: 'Redação', correcao: 'Correção', analise: 'Análise de desempenho' };
