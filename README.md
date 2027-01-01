# Controle de Estudos 2027

Gestão de estudos para concursos (Controle, TI e PRF): planejamento, registro de tempo, controle de questões e relatórios.

## Funcionalidades
- **Plano de Estudos:** semana de 30h gerada e editável, checklist, progresso, conteúdo programático, consolidação mensal e anual, base da pesquisa.
- **Registro de Estudos:** calendário, histórico com filtros, lançamento manual e cronômetro salvo no banco, disciplinas.
- **Controle de Questões:** por disciplina, banca e matéria; totais; desempenho; perfil das bancas.
- **Relatórios Analíticos:** filtros combináveis, indicadores, gráficos e cruzamentos.
- **Sincronização:** indicador de estado, fila para quando cair a conexão, detecção de conflitos, backup em JSON.

## Tecnologias
HTML, CSS e JavaScript (módulos ES, sem etapa de build), Supabase (PostgreSQL, Auth, Realtime), supabase-js incluído em `assets/`.

## Instalação
1. **Banco:** no Supabase, abra *SQL Editor*, cole `database/schema.sql` e execute.
2. **Chave pública:** *Project Settings → API Keys*; copie a *publishable* (ou *anon*) para `js/config.js`. **Nunca** use a `service_role`/`secret`.
3. **Publicar na Vercel:** *Add New → Project*, importe este repositório, framework *Other*, sem comando de build.
4. **Endereço do login:** no Supabase, *Authentication → URL Configuration*, informe a URL da Vercel em *Site URL* e *Redirect URLs*.
5. Abra o site, crie sua conta, confirme o e-mail e entre. Depois desative novos cadastros em *Authentication → Sign In / Providers* se o uso for só seu.
6. Em *Plano de Estudos*, clique em **Instalar plano sugerido** e em **Gerar semana sugerida**.

As políticas de segurança (RLS) já são criadas pelo script. Detalhes em [docs/BANCO.md](docs/BANCO.md). Fontes do plano em [docs/PESQUISA.md](docs/PESQUISA.md).

## Estrutura
```
js/domain   regras e cálculos puros
js/data     persistência e sincronização
js/ui       componentes e gráficos
js/views    as quatro abas
database    instalação do banco
tests       testes
```

## Manutenção e testes
```
npm install
npm test                 # cálculos e gerador de semanas
npm run servidor-teste   # API simulada sobre Postgres local
npm run e2e              # navegador (requer Playwright para Python), com o servidor ativo
```
Reinicie o servidor de teste antes de cada `e2e`. Os testes **não** cobrem o Supabase real (login por e-mail e Realtime); confira-os após publicar, com dois aparelhos.

Para atualizar o sistema, envie as alterações ao GitHub; a Vercel republica sozinha.

## Como funciona sem internet
Com o site já aberto (ou recarregável pelo cache do navegador), os lançamentos ficam numa fila no aparelho e são enviados quando a conexão voltar. Abrir o site do zero sem internet não é suportado.
