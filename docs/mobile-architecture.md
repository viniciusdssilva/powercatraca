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
- Sem backend ou analytics. O armazenamento local usa o módulo FileSystem do Expo
  no iOS e Android e o armazenamento do navegador na web.
- O arquivo legado não é alvo do ESLint móvel: é uma referência imutável,
  exercitada por testes diferenciais. O motor copiado continua sob ESLint.

## Integridade do MOTOR

O SHA-256 funcional aprovado é
`bf9ca448af504b2876c3dcce201ea5fb161a2202c778a3435a03a0b4c32a772c`.
O verificador confere a função, o bloco protegido do legado e o arquivo móvel
completo, incluindo a função auxiliar `clamp`. Os finais de linha são
normalizados para LF.

A configuração do Expo e a do Jest chamam o verificador antes de iniciar
exportações ou testes. O hook `eas-build-post-install` também verifica
o hash no build do EAS. Qualquer mudança no MOTOR exige autorização explícita,
teste diferencial contra o original, atualização explícita do hash e registro
nesta documentação e na resposta que acompanha a mudança.

Para as batidas `12:04 13:16 13:46`, a tabela 0127 retorna **20:04** para
Jornada Completa. A tabela 0107 termina às 20:00 e retorna ausência de
projeção para a mesma meta. A tela informa qual tabela e faixa estão em uso.

## Fronteira do portal

O app consulta `https://app.cedserj.com.br/Marcacoes` ao abrir e ao acionar
**Reler marcações**. No iOS e Android, a WebView apresenta a página oficial de
login quando falta uma sessão. O armazenamento de sessão da WebView é gerenciado
pelo sistema e pelo portal. O aplicativo recebe apenas data, horário e sentido
das batidas admitidas, com validação da página, do domínio e da sequência.
Batidas consecutivas no mesmo minuto e no mesmo sentido são consideradas uma
só. Se a sequência continuar ambígua, a tela mostra os registros do portal
para conferência e preserva as marcações já aplicadas.
No Android, a leitura exige o canal da WebView que informa a origem da mensagem.

Na web, a consulta HTTPS usa os cookies do navegador e depende das políticas de
CORS e de cookies do portal. **Acessar CEDSERJ** abre a página oficial e permite
uma tentativa de leitura ao retornar. A consulta permanece direta ao portal.

Para desenvolvimento local no Windows, encerre o Expo na porta 8081 e feche o
Edge usado pelo Playwright. Execute `npm install` se as dependências ainda
precisarem ser atualizadas. Inicie com `npm run web:cedserj`. O comando abre o
PowerCatraca no perfil `PowerCatraca/cedserj-playwright` do Edge em
`%LOCALAPPDATA%`. Caso o portal peça login, entre na aba oficial, volte à aba do
app e clique em **Reler marcações**.

Nesse modo de desenvolvimento, o Playwright intercepta a leitura em uma rota
da própria aba local. Ele navega até o portal com o perfil dedicado e retorna
apenas a data, os horários e os sentidos das batidas desse dia. Os cookies
permanecem no navegador. A rota existe apenas nessa aba, sem um servidor de
marcações acessível pela rede.

## Persistência local

Batidas aplicadas, origem da edição e resultado da última leitura são guardados
com a data local. Quando o app abre ou detecta uma virada de dia, a data é
revalidada. A leitura automática preserva edições manuais do dia e sinaliza
diferenças. A releitura solicitada substitui a lista somente com uma resposta
validada, inclusive quando a tabela retorna zero batidas.

No iOS e Android as batidas do dia ficam no cache privado do app, que o sistema
pode limpar sob pressão de armazenamento. A tabela ativa e a última tabela
personalizada ficam em documentos privados, com vida útil independente.
Na web o armazenamento é por origem e perfil do navegador.

Crédito máximo em branco equivale a zero. O intervalo de almoço é opcional.
Ao preencher um de seus limites, é necessário informar o outro para definir
o intervalo. A validação da tabela roda ao salvar.

## Cobertura e limitações

A implementação é utilizável com entrada manual, cinco tabelas e tabela
personalizada persistida, F1, saldo e projeções. A migração do ícone original e
a validação visual no iOS
27, VoiceOver, tamanhos de texto, teclado e snapshots continuam pendentes.

A paleta definida para um gráfico futuro é ausência `#7F7F7F`, saldo negativo
`#A50101`, prejuízo ou limite `#1A1A1A`, jornada zerada `#009933`, saldo positivo
`#1E428B` e marcador `#FFC90E`.

Ocultar a interface via AppState é uma redução de exposição, não uma garantia
contra snapshots do sistema. Validar proteção nativa antes de liberar dados reais.

A extração foi executada localmente sobre a página salva. O ambiente não
resolveu o DNS do portal. Login, redirecionamentos reais, releitura autenticada
e comportamento dos cookies ainda precisam ser testados em dispositivo.

## Referências

- https://docs.expo.dev/versions/v58.0.0/
- https://docs.expo.dev/versions/v58.0.0/sdk/ui.md
- https://docs.expo.dev/versions/v58.0.0/sdk/router/stack.md
- https://developer.apple.com/design/human-interface-guidelines
- https://mas.owasp.org/MASVS/
- https://mas.owasp.org/MASTG/
