# Arquitetura móvel

## Camadas

| Área              | Implementação                                                                                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Interface         | Expo SDK 58, Expo Router e React Native. A rota inicial monta `src/components/journey-screen.tsx`.                                                                                                                                        |
| Cálculo           | `src/domain/motor.js` contém o motor protegido. `journey.ts` trata formato, projeções e apresentação do saldo. `schedule.ts` valida as tabelas.                                                                                           |
| Estado            | `src/hooks/use-day-marks.ts` coordena o dia local, edição, consulta, autenticação e descarte de respostas atrasadas.                                                                                                                      |
| Portal            | `src/portal/cedserj.ts` monta URLs e valida respostas. `read-marks-page.cjs` é a fonte do leitor para nativo, web e Playwright.                                                                                                           |
| Armazenamento     | `src/storage` valida os registros. O cache móvel guarda as marcações. O módulo em `modules/powercatraca-storage` guarda preferências em armazenamento privado excluído de backup. Na web, usa-se o armazenamento da origem do aplicativo. |
| Integração nativa | `app.json`, plugins em `scripts/`, módulo em `modules/` e patch versionado em `patches/`. O Expo gera os projetos Android e iOS.                                                                                                          |

## Motor protegido

O SHA-256 da função aprovada é `bf9ca448af504b2876c3dcce201ea5fb161a2202c778a3435a03a0b4c32a772c`. O verificador também confere o arquivo móvel inteiro e o bloco legado, incluindo as dependências da função. A autorização explícita, os testes diferenciais e o registro da mudança são requisitos para alterar o MOTOR.

As referências versionadas são `legacy/src/powercatraca.js` (RC7) e `legacy/referencia-historica-powercatraca-original.js`. O arquivo distribuído dentro de `legacy/dist/` é um artefato opcional. Para `12:04 13:16 13:46` na tabela 0127, a Jornada Completa é às **20:04**.

## Fluxos do CEDSERJ

A consulta é ao endereço `https://app.cedserj.com.br/Marcacoes?datadodia=AAAA-MM-DD`. Ela ocorre ao abrir, ao concluir o login ou ao tocar em **Reler**. O relógio da interface atualiza apenas os cálculos locais.

No iOS e no Android, a consulta silenciosa usa uma WebView oculta. Quando o usuário autentica, a WebView mostra o formulário HTTPS oficial. A tela carrega os recursos originais do formulário em HTTPS, inclusive Bootstrap, Font Awesome, DataTables e jQuery nos quatro CDNs listados em [Privacidade e segurança](privacy-and-security.md). A navegação principal e o envio do formulário ficam no portal do CEDSERJ. Os destinos de telemetria do portal permanecem bloqueados pela política da WebView.

Após a autenticação, é permitida uma tentativa de voltar da página inicial para as marcações. A ponte nativa só entrega mensagens da página principal de marcações no domínio oficial. O leitor valida data, estrutura da tabela, ordem e sentidos. Segundos são truncados para usar a precisão de minutos do cálculo.

Uma leitura automática preserva as edições manuais. **Reler** pode substituí-las quando o portal retorna uma lista válida e não vazia. Se a leitura válida retornar vazia, o aviso aparece em vermelho e o botão **Acessar CEDSERJ** abre a consulta do dia no navegador externo. Marcações manuais e ajustes de Saída a Serviço ficam preservados. Leituras ambíguas, incompletas e erros de rede seguem seus fluxos próprios.

Na web, as consultas usam o navegador, dependem de CORS e não seguem redirecionamentos automaticamente. Em desenvolvimento, `npm run web:cedserj` abre um perfil dedicado do Edge. A rota de leitura é interceptada na aba local e consulta o HTML com uma sessão do navegador, sem executar os scripts da página de marcações. A porta 8081 deve estar livre. O perfil fica em `~/Library/Application Support/PowerCatraca/cedserj-playwright` no macOS ou sob `%LOCALAPPDATA%\PowerCatraca\cedserj-playwright` no Windows.

## Dados do dia e preferências

As marcações aplicadas, a última lista oficial e a origem da edição são associadas à data do dispositivo. O app revalida a data ao abrir, ao retornar do segundo plano e antes de aplicar respostas de consulta. O armazenamento móvel de marcações é cache, sujeito à limpeza pelo sistema.

A tabela ativa, a tabela personalizada e a jornada preferida ficam salvas entre os dias. A referência de saída preferida, quando o usuário não escolheu uma, é o **Início do zero** calculado com entrada no **Início flexível** da tabela ativa. Uma preferência fora da faixa de outra tabela continua salva e fica sem projeção de saldo naquela tabela.

Veja [Privacidade e segurança](privacy-and-security.md) para os controles por plataforma e [Retomada](retomada.md) para gerar os projetos nativos e validar um checkout.
