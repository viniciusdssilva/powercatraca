# Revisão de qualidade e segurança

A revisão abrange o motor de cálculo, a edição da jornada, a consulta e o login no CEDSERJ, a retenção local, os componentes nativos, a exportação web, as dependências e a execução dos testes em um checkout limpo.

## Achados e correções

| Prioridade | Achado                                                                                                                                                                                                             | Correção e verificação                                                                                                                                                                                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Alta       | O exemplo do CEDSERJ versionado incluía dados pessoais da página autenticada.                                                                                                                                      | Retirei a captura do conjunto de arquivos versionados e guardei o original em um caminho local ignorado. Os testes usam HTML sintético, sem identificação, links externos ou scripts do portal. O arquivo original ainda está em commits anteriores.                                         |
| Média      | Eventos de autenticação e de erro podiam chegar após a virada do dia e alterar o estado da jornada nova.                                                                                                           | Validei a data e o identificador de consulta em todos os retornos. Cancelamento, expiração e desmontagem encerram o temporizador e o pedido em andamento. A suíte simula a virada do dia e a expiração de uma consulta web.                                                                  |
| Média      | Uma leitura automática podia restaurar marcações apagadas manualmente. Na web, a releitura após autenticação também podia substituir uma edição que ainda estava em memória por uma cópia antiga do armazenamento. | A mesclagem preserva edições manuais, incluindo uma lista vazia e uma edição que teve falha de gravação. O botão **Reler** substitui o conteúdo manual após uma consulta bem-sucedida com marcações. Uma resposta vazia preserva o conteúdo manual e oferece acesso ao portal.               |
| Média      | Uma resposta parcial com tabela vazia era interpretada como ausência de marcações. Respostas web podiam ser carregadas integralmente na memória antes da validação.                                                | Exigi evidência explícita para um dia vazio, rejeitei filtros de data duplicados e aceitei empates válidos em tabelas decrescentes. O leitor web limita o corpo antes de interpretar o HTML e valida o tipo de conteúdo.                                                                     |
| Média      | A WebView do Android ainda podia instanciar uma janela auxiliar ou oferecer mecanismos de seleção de arquivos e permissões. A versão Debug também podia encaminhar mensagens do console do portal.                 | O código nativo bloqueia pop-ups, seleção de arquivos, mídia e localização no Android e descarta o console. No iOS, a WebView nega captura de mídia e cancela o seletor de arquivos nas versões que expõem esse callback. Os títulos da página deixaram de ser encaminhados ao React Native. |
| Média      | O build não verificava se o patch de privacidade estava aplicado. O manifesto gerado do Android incluía permissões legadas de armazenamento externo.                                                               | A configuração do Expo e a verificação de build exigem o patch. Confirmei a ausência das duas permissões de armazenamento externo no manifesto mesclado de Release.                                                                                                                          |
| Média      | A suíte dependia de um artefato do bookmarklet que não existe em um checkout limpo. Ausência de etapas automatizadas permitia que isso passasse despercebido.                                                      | Os testes diferenciais usam as referências de código versionadas. A integridade do motor e do leitor gerado é verificada antes dos testes. O GitHub Actions executa a etapa de qualidade em pushes e pull requests.                                                                          |
| Baixa      | Tabelas personalizadas persistidas por versões anteriores podiam cair no padrão mesmo quando seus valores correspondiam a outro preset. A saída preferida era recalculada a cada edição do campo.                  | A restauração mantém o preset correspondente. A saída preferida e o estado do cabeçalho são recalculados quando suas entradas mudam.                                                                                                                                                         |
| Baixa      | A seção de privacidade mantinha o estado de expansão e a rolagem no componente principal. O botão de voltar do Android não cancelava explicitamente o login.                                                       | Isolei a seção em um componente que cancela a rolagem agendada quando é recolhido ou desmontado. O botão de voltar cancela e interrompe o carregamento do portal.                                                                                                                            |

## Verificação contínua

`npm run check` verifica as fontes protegidas e o patch nativo, roda lint, checagem estática de tipos, formatação e testes com cobertura. As regras do motor continuam sob proteção de hash. Os testes diferenciais comparam saldos e projeções com as duas referências do bookmarklet. A suíte também testa fronteiras em que uma falha poderia perder ou misturar registros.

- A etapa de testes cobre o código de jornada, portal, armazenamento e interface. Os limites mínimos de cobertura estão na configuração do Jest.
- A etapa completa passou no projeto e em uma cópia limpa, instalada por `npm ci`, sem o artefato local do bookmarklet nem a captura autenticada. A cópia limpa usou o fuso `America/Sao_Paulo`.

- Vencimento e cancelamento de consultas e respostas fora do dia.
- Preservação de dados manuais diante de resultados oficiais e falhas de gravação.
- Validação de HTML, mensagens, redirecionamentos, tipos de conteúdo e tamanho de resposta.
- Separação entre os recursos de CDN usados pelo portal e as rotas permitidas para navegação e leitura de marcações.
- Recuperação de arquivos após interrupção e migração para armazenamento privado.
- Estado da interface, cancelamento do portal e expansão do texto de privacidade.

O CI usa a versão 24 do Node, instala pelo lockfile e trata avisos de segurança altos ou críticos das dependências de produção como falha. O npm registrou 51 ocorrências moderadas na árvore de produção e 53 incluindo desenvolvimento, todas derivadas de quatro avisos em `glob` e `minimatch`. O npm não oferece correção dentro das versões aceitas por Expo e Jest. Esses pacotes processam padrões no ferramental de build ou teste, fora do processamento de marcações do app.

## Validação em dispositivo

A compilação dos componentes e recursos Android de Release, a checagem da WebView com o compilador do SDK iOS e a exportação dos bundles Android, iOS e web verificam a integração com as ferramentas de cada plataforma. O `xcodebuild` do ambiente recusou abrir o workspace. A validação de login real, tráfego da WebView, comportamento do portal em um dia sem marcações, backup e restauração e da build completa do iOS depende de execução no dispositivo ou em um ambiente com Xcode funcional.

Os limites de rede e armazenamento estão descritos em [privacy-and-security.md](privacy-and-security.md). O Android não oferece ao app todos os redirecionamentos internos de recursos da WebView. A garantia de seleção de arquivos no iOS depende da versão do WebKit. A navegação iniciada pelo usuário no navegador externo e os backups históricos seguem as políticas do navegador e do sistema.

Referências de dependências

- [Glob e cancelamento](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4)
- [Glob e padrões de exclusão](https://github.com/advisories/GHSA-qxr8-q827-836c)
- [Minimatch e expansão de padrões](https://github.com/advisories/GHSA-g3hv-75wg-m249)
- [Minimatch e escape de padrões](https://github.com/advisories/GHSA-c859-jr93-m5j4)
