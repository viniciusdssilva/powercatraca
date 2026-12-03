# Requisitos funcionais

- O PowerCatraca calcula a jornada usando marcações manuais ou a consulta do dia no CEDSERJ. Os cálculos usam a tabela ativa e são locais.
- A interface aceita horários em HH:MM, com segundos opcionais descartados. Pares entre parênteses indicam Saída a Serviço. Uma entrada inválida não substitui a jornada aplicada.
- O cabeçalho mostra a situação atual. As projeções incluem Mínimo, Jornada 6h00, Início do zero, Jornada Completa, Crédito máximo, Fim da faixa e a jornada preferida quando aplicável. Em dias sem marcações, a seção de jornada mostra **Situação**.
- As cinco tabelas predefinidas e a tabela personalizada têm validação de horários. O editor reconhece valores equivalentes a uma tabela predefinida. A tabela e a jornada preferida ficam salvas para os próximos dias.
- A consulta automática preserva edições manuais. Uma releitura com marcações válidas pode substituí-las. Uma leitura vazia preserva as marcações manuais e oferece o botão **Acessar CEDSERJ**. Uma leitura incompleta mostra o aviso para conferência. Respostas de outro dia são descartadas.
- A autenticação móvel usa o formulário oficial. O app não lê os campos de usuário ou senha e não cria um servidor de consulta. O acesso pela WebView fica limitado à infraestrutura oficial.
- Mudanças na aparência, no armazenamento, no build ou na integração com o portal preservam o motor protegido e os testes diferenciais.
