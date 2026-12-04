-- Dados de teste para a tabela public.shift_reports (execute no SQL Editor do Supabase)
insert into public.shift_reports (
  periodo,
  data_turno,
  seniores,
  pts_emitidas,
  teve_vazamento,
  detalhe_vazamento,
  usou_mantas,
  detalhe_mantas,
  ocorrencia_turno,
  frotas_fora_servico,
  frotas_hibernacao,
  observacoes_extra,
  lider_servico
) values
(
  'MANHÃ (06:00 às 15:00)',
  current_date,
  'Carlos Silva, Marcos Lima',
  '03',
  false,
  '',
  false,
  '',
  'Passagem de turno realizada sem intercorrências na pista.',
  '[{"id":"t1","prefixo":"2131","motivo":"Manutenção preventiva."}]'::jsonb,
  '[{"id":"th1","prefixo":"2122","motivo":"Em modo de hibernação."}]'::jsonb,
  'Teste de registro inserido com sucesso.',
  'André Santos'
),
(
  'TARDE (15:00 às 00:00)',
  current_date,
  'Juliana Costa, Rafael Souza',
  '05',
  true,
  'Frota 1437 com pequeno gotejamento no box 12, contido imediatamente.',
  true,
  '2 mantas absorventes utilizadas e descartadas em bombona contaminada.',
  'Atendimento rápido de contenção ambiental no pátio.',
  '[{"id":"t2","prefixo":"1437","motivo":"Vazamento de água no radiador."},{"id":"t3","prefixo":"2164","motivo":"Em serviço externo."}]'::jsonb,
  '[{"id":"th2","prefixo":"2140","motivo":"Em modo de hibernação."}]'::jsonb,
  'Acompanhar retorno da manutenção.',
  'André Santos'
),
(
  'MADRUGADA (21:00 às 06:00)',
  current_date - interval '1 day',
  'Bruno Alves',
  '01',
  false,
  '',
  false,
  '',
  'Operação noturna normalizada.',
  '[]'::jsonb,
  '[{"id":"th3","prefixo":"2145","motivo":"Em modo de hibernação."}]'::jsonb,
  '',
  'Roberto Dias'
);

-- Verificação dos dados inseridos
select id, data_turno, periodo, lider_servico, created_at
from public.shift_reports
order by created_at desc
limit 10;
