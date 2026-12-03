# Privacidade e segurança da PowerCatraca

## Autenticação e consulta

- A autenticação usa o formulário HTTPS oficial do CEDSERJ. O código da PowerCatraca não lê os valores de usuário ou senha, não preenche esses campos e não os salva nem encaminha. O formulário móvel roda em uma WebView e a sessão web é feita no navegador.
- A leitura da área autenticada é limitada a `https://app.cedserj.com.br/Marcacoes` e valida a data da consulta. O portal pode abrir páginas intermediárias de autenticação e de retorno no mesmo domínio. O leitor extrai os registros em memória, sem alterar o site. As marcações recebidas são validadas antes de atualizar a jornada.
- No iOS e no Android, o código nativo verifica a origem e o quadro principal da página antes de repassar mensagens de `/Marcacoes` ao React Native. O Android exige o canal que identifica o remetente e desativa a alternativa antiga. A tela interna bloqueia janelas adicionais e downloads.
- No Android, a tela interna recusa seleção de arquivos, acesso à localização e captura de mídia. O manifesto exclui as permissões legadas de armazenamento externo. No iOS, a captura de mídia está desativada. A seleção de arquivos é recusada nas versões do iOS que oferecem o callback nativo correspondente, a partir do iOS 18.4.
- O iOS usa domínios vinculados ao app, uma política nativa de navegação e regras de conteúdo do WebKit. O Android verifica a navegação e as requisições que a WebView expõe ao app. Em Release, a configuração de rede do Android bloqueia HTTP e configura confiança TLS para o host oficial e os quatro CDNs autorizados. Builds Debug permitem a rede de desenvolvimento do Expo e conservam os controles da WebView.
- A WebView pode carregar recursos HTTPS de `cdn.jsdelivr.net`, `cdnjs.cloudflare.com`, `cdn.datatables.net` e `code.jquery.com`, usados pelo próprio portal. Esses hosts não podem abrir a página principal nem enviar o formulário de login. Os scripts carregados pelo portal executam no contexto da página oficial. A ponte de marcações continua restrita ao quadro principal da página de consulta.
- No navegador, a consulta não segue redirecionamentos automaticamente e o leitor analisa o HTML em um elemento inerte. O leitor local de desenvolvimento também impede redirecionamentos automáticos e analisa o HTML sem abrir uma página autenticada do portal para a consulta. A abertura do CEDSERJ pelo navegador externo é uma navegação iniciada pelo usuário e segue as políticas do navegador e do portal.
- A WebView ou o navegador gerencia os cookies. No Android, a persistência da sessão usa a operação de gravação do gerenciador de cookies sem ler seus valores. No iOS, a WebView usa seu próprio armazenamento e o compartilhamento de cookies com o app fica desativado.

## Dados da jornada

- Os cálculos rodam no dispositivo. O fluxo da jornada não envia horários de ponto, edições manuais, saldos ou preferências para servidores da PowerCatraca, do Expo ou de análise. Nas consultas ao CEDSERJ são usados a data solicitada e os dados de autenticação que o navegador ou a WebView gerencia.
- A tela consulta o portal ao abrir, no fluxo de autenticação e ao tocar em **Reler**. Na web, o retorno à aba pode disparar uma tentativa após abrir o portal para login. O temporizador do cabeçalho só atualiza cálculos e a interface.
- As marcações nativas são guardadas no cache do app. Elas são reutilizadas somente no dia correspondente e o registro anterior é descartado quando o app verifica a mudança de data.
- A leitura vazia exibe um aviso e conserva as marcações inseridas ou ajustadas manualmente. O botão do aviso abre o dia consultado no navegador externo.
- A tabela e a Jornada preferida ficam em armazenamento privado excluído de backup. O Android usa `noBackupFilesDir` e regras de exclusão de backup e transferência. O iOS usa uma pasta em Application Support marcada como excluída. A primeira leitura migra as preferências já existentes e remove os arquivos antigos depois de gravar a cópia privada.
- A exclusão completa do app remove seu armazenamento privado. A opção do iOS de desinstalar mantendo documentos e dados preserva esse armazenamento. Sessões abertas no navegador externo, arquivos públicos criados anteriormente e backups históricos seguem as regras do sistema ou do navegador. Na web, as marcações e preferências ficam no armazenamento local do site e podem ser removidas pelos controles do navegador.

## Manutenção

Os controles nativos dependem do plugin do Expo em `scripts/with-portal-privacy.cjs`, do módulo local em `modules/powercatraca-storage` e do patch da versão fixada de `react-native-webview`. O patch é aplicado em `postinstall`. As mudanças exigem uma nova compilação iOS ou Android. Expo Go e versões instaladas sem o módulo de privacidade não abrem a tela interna do portal.

Ao atualizar Expo ou a WebView, revisar a política nativa e validar login, consulta do dia, redirecionamentos, envios de formulário, recursos externos, mensagens de quadros internos, downloads e migração de uma instalação anterior. A WebView do Android não entrega todas as etapas de um redirecionamento de recurso ao callback de interceptação, por isso a política TLS de Release complementa a validação das URLs. Testes de código e de compilação não substituem a validação em dispositivo com uma sessão do portal.

Referências da plataforma

- [Android Auto Backup](https://developer.android.com/identity/data/autobackup)
- [Android Network Security Configuration](https://developer.android.com/privacy-and-security/security-config)
- [Android WebViewClient](https://developer.android.com/reference/android/webkit/WebViewClient)
- [Armazenamento e backups no iOS](https://developer.apple.com/documentation/foundation/using-the-file-system-effectively)
- [WebKit App-Bound Domains](https://webkit.org/blog/10882/app-bound-domains/)
- [WebKit Content Blockers](https://webkit.org/blog/3476/content-blockers-first-look/)
