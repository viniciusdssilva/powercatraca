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
projeção para a mesma meta.

## Fronteira do portal

Ao abrir ou tocar em **Reler**, o app solicita `/Marcacoes?datadodia=AAAA-MM-DD`
no domínio `https://app.cedserj.com.br`. No iOS e Android, a consulta acontece
em uma WebView oculta que usa os cookies do portal. O app oferece **Autenticar no
CEDSERJ** quando a consulta inicial falha ou quando o portal pede login. Falhas
de rede, navegação e leitura têm mensagens próprias. O aplicativo recebe apenas
data, horário e sentido das batidas admitidas, com validação da página, do domínio
e da sequência.
Batidas consecutivas no mesmo minuto e no mesmo sentido são consideradas uma
só. Se a sequência parecer incompleta, a tela mostra os horários do portal
para conferência, abaixo dos controles de edição, e preserva o conteúdo do campo.
O botão **Acessar CEDSERJ** abre a consulta do dia no navegador externo.
O aviso de leitura sai ao tocar em **Aplicar**. Se o campo contiver um erro,
a edição é rejeitada e o aviso **Marcações inválidas** aparece abaixo do campo.
No Android, a leitura exige o canal da WebView que informa a origem da mensagem.

Na web, a consulta HTTPS usa os cookies do navegador e depende das políticas de
CORS e de cookies do portal. **Autenticar no CEDSERJ** abre a página oficial.
Quando a aba do app volta a receber o foco, o app tenta ler as marcações.

Para desenvolvimento web local no macOS ou Windows, instale o Microsoft Edge e
inicie o app com `npm run web:cedserj`, com a porta 8081 livre. O perfil
`PowerCatraca/cedserj-playwright` fica em `~/Library/Application Support` no macOS
e em `%LOCALAPPDATA%` no Windows. Quando o app oferecer **Autenticar no CEDSERJ**,
entre na aba oficial e volte à aba do app.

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

A tela de jornada permanece montada ao alternar de app. Suas informações podem
aparecer na prévia do seletor de apps. O formulário do portal é ocultado via
AppState enquanto o app está inativo. Esse comportamento ainda precisa ser
validado para snapshots do sistema no dispositivo.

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

### Autenticação do CEDSERJ e saída preferida

No app nativo, **Autenticar no CEDSERJ** abre o formulário oficial com o endereço
das marcações do dia como destino de retorno. O usuário digita as credenciais no
próprio portal. O formulário pode ficar aberto enquanto o usuário digita. Ao
enviar o formulário, a WebView aguarda a resposta. Se o portal retornar à sua
página inicial, o app tenta abrir as marcações do dia uma vez. A consulta só é
concluída depois de validar origem, data e conteúdo da resposta. Uma releitura
explícita e bem-sucedida é necessária para substituir edições aplicadas localmente.

O script da WebView é gerado a partir do leitor compartilhado com
`npm run generate:portal-reader`. Os testes verificam se o script gerado está
atualizado. Ele é distribuído como texto JavaScript independente do Hermes.

A saída preferida escolhida é salva no dispositivo, sem expiração diária. Sem
uma preferência salva, o cartão usa o horário de **Início do zero** calculado
com uma única entrada no **Início flexível** da tabela ativa. O saldo projetado
usa as marcações do dia. Em dias sem batidas, só aparece o cartão **Situação**.
A faixa da tabela ativa limita o seletor. Quando a tabela muda, a preferência anterior
permanece salva e o saldo fica indisponível se o horário estiver fora da nova
faixa. Em jornadas encerradas, a projeção substitui apenas a saída final real
pelo horário preferido.
No iOS, o diálogo usa o seletor de horário nativo em rolagem.
