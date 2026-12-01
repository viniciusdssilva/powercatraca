# PowerCatraca móvel — primeira implementação

## Leitura do legado

Referências: `legacy/restart.txt`, `legacy/src/powercatraca.js`,
`legacy/referencia-historica-powercatraca-original.js` e o artefato distribuído.
O restart descreve versões até 2.16; o fonte presente identifica 2.18.0RC7.
O fonte é a autoridade funcional, não o histórico de mensagens.

O motor alterna entrada/saída, limita os períodos à faixa flexível, trata F1
pela marcação negativa, aplica os dois regimes de almoço no limite de 360 minutos,
tolerância de débito e teto de crédito. Ausência é `null`, não zero.
O adaptador SharePoint, Shadow DOM, eventos de mouse e localStorage não pertencem
ao domínio móvel. Não reutilizar o bookmarklet inteiro dentro de uma WebView.

## Decisões

- Expo SDK 58 e Expo Router mantidos. Não é necessária uma troca de framework.
- `src/domain/motor.js`: cópia literal da função protegida. Declaração TypeScript
  separada evita reescrever o motor apenas para adicionar tipos.
- `src/domain/journey.ts`: validação de entrada, tabelas, formatação e projeções.
  Sem React Native, DOM, armazenamento ou rede.
- Tela nativa com controles universais `@expo/ui` já instalados, navegação nativa,
  tema claro/escuro, rolagem e largura adaptável. Rotação e iPad habilitados.
- Sem novas dependências, backend, analytics ou persistência de marcações.
- O arquivo legado não é alvo do ESLint móvel: é uma referência imutável,
  exercitada por testes diferenciais. O motor copiado continua sob ESLint.

## Fronteira do portal

O usuário autorizou a transmissão direta para `https://app.cedserj.com.br`
e a persistência dos cookies como no próprio site. Senhas nunca devem ser lidas
pelo JavaScript do app, e cookies não devem cruzar a ponte para o domínio.
As marcações extraídas e resultados permanecem na memória.

Uma sessão em navegador externo não fornece acesso ao DOM autenticado para
extração. A integração precisará de WebView isolada ou de um mecanismo oficial
oferecido pelo portal. Não pressupor OAuth, endpoints ou seletores de DOM.

Antes de habilitar a integração:

1. Observar login, redirecionamentos e página autenticada com autorização do usuário.
2. Restringir navegação a HTTPS e origens verificadas; bloquear esquemas externos,
   janelas e downloads não necessários. Não ignorar erros TLS.
3. Extrair somente a tabela e a data verificadas, nunca todos os horários da página.
4. Validar origem, tamanho, schema, data e ordenação de mensagens recebidas.
   A ponte não pode executar comandos ou código recebido do portal.
5. Tratar sessão expirada, ausência de registros, alterações de HTML e erro de rede
   sem substituir registros válidos por dados parciais ou de outro dia.
6. Implementar logout e remoção real dos cookies/cache da sessão; verificar reinício,
   backups, troca de conta e isolamento de cookies em dispositivos iOS/Android.

## Cobertura e limitações

A primeira implementação é utilizável com entrada manual, cinco tabelas, F1,
saldo, projeções e consulta da evolução por minuto. Ainda não equivale ao produto
completo: integração CEDSERJ, tabela personalizada, gráfico final, ícone original,
validação visual no iOS 27, VoiceOver, tamanhos de texto, teclado, captura de tela,
backup e revisão de dependências para release continuam pendentes.

Ocultar a interface via AppState é uma redução de exposição, não uma garantia
contra snapshots do sistema. Validar proteção nativa antes de liberar dados reais.

O ambiente não resolveu o DNS do portal e a consulta web também falhou. Nenhum
login, extração autenticada ou comportamento de cookie foi validado. Não publicar
esta versão como pronta nem afirmar segurança ou conformidade integral com HIG.

## Referências

- https://docs.expo.dev/versions/v58.0.0/
- https://docs.expo.dev/versions/v58.0.0/sdk/ui.md
- https://docs.expo.dev/versions/v58.0.0/sdk/router/stack.md
- https://developer.apple.com/design/human-interface-guidelines
- https://mas.owasp.org/MASVS/
- https://mas.owasp.org/MASTG/
