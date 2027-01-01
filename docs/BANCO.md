# Banco de dados

Script completo: [`database/schema.sql`](../database/schema.sql).

## Relacionamentos
`auth.users` → `disciplinas` → `materias` → `assuntos`; `disciplinas` ↔ `areas` por `disciplina_areas`.
`planejamentos`, `atividades`, `questoes` e `sessoes_cronometro` apontam para disciplina/matéria por chave estrangeira composta `(id, user_id)`, o que impede ligar registros de usuários diferentes.

## Tabelas (colunas além das comuns)
Comuns: `id uuid PK`, `user_id uuid`, `criado_em`, `atualizado_em timestamptz`, `versao int`, `excluido_em timestamptz` (exclusão lógica).

| Tabela | Colunas próprias |
|---|---|
| areas, bancas | id text PK, nome, ordem (somente leitura) |
| perfis | id (= auth.users), nome |
| disciplinas | nome, cor, observacoes, ordem |
| disciplina_areas | disciplina_id, area_id (único por par) |
| materias | disciplina_id, nome, prioridade (1–3), ordem, concluida_em |
| assuntos | materia_id, nome, ordem, concluido_em |
| planejamentos | data date, horario, tipo, disciplina_id, materia_id, assunto_id, area_id, duracao_min, concluido, concluido_em, observacoes, ordem |
| sessoes_cronometro | disciplina_id, materia_id, status, iniciado_em, pausado_em, pausado_ms bigint, encerrado_em |
| atividades | disciplina_id, materia_id, data, duracao_seg, modalidade, inicio, fim, sessao_id (único), observacoes |
| questoes | disciplina_id, materia_id, banca_id, numero, assunto, dica, resultado (acerto/erro/nulo), data_registro |
| totais_questoes | materia_id, banca_id, total (único por matéria+banca) |
| configuracoes | chave, valor jsonb (reservada) |
| relatorios | periodo (`AAAA-MM` ou `AAAA`), dados jsonb |
| historico_alteracoes | tabela, registro_id, operacao, anterior jsonb, feito_em |

## Regras no banco
- `domingo_exclusivo`: domingo só aceita simulado, redação, correção e análise.
- `uma_sessao_ativa`: um cronômetro em andamento por usuário.
- `questao_sem_duplicidade`: mesma identificação não se repete por matéria e banca.
- `atividades.id = sessão` e `sessao_id` único: cada cronômetro conta uma vez.

## Índices
Por usuário+data (planejamentos, atividades, questões), por chaves estrangeiras e por histórico.

## Segurança
RLS em todas as tabelas: cada usuário lê e grava apenas linhas com `user_id = auth.uid()`; `anon` não tem acesso.

## Funções e gatilhos
- `tocar_registro`: incrementa `versao` (base da detecção de conflito).
- `auditar`: guarda a versão anterior de atividades, questões e planejamento.
- `novo_usuario`: cria o perfil.
- `cronometro_acao(sessao, acao, em, disciplina, materia)`: iniciar, pausar, retomar, concluir e cancelar, de forma idempotente.
