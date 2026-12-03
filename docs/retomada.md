# Retomada do PowerCatraca

## Começar em outro computador

Instale Git e Node.js 24. Até a validação do código e dos testes, os SDKs móveis e uma conta CEDSERJ são dispensáveis.

```sh
git clone https://github.com/viniciusdssilva/powercatraca.git
cd powercatraca
npm ci
npm run check
```

Se o repositório já estiver clonado, confira `git status --short` antes de `git pull --ff-only`. Use `npm ci` depois de atualizar o lockfile. O `postinstall` aplica o patch da WebView. O CI roda a mesma etapa de qualidade e audita as dependências de produção.

## Executar por plataforma

| Plataforma | Preparação e comando                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Web        | `npm run web`. A consulta comum depende das políticas do portal. Para ler pelo perfil dedicado no Mac ou Windows, instale o Edge e rode `npm run web:cedserj` com a porta 8081 livre.             |
| Android    | Instale Android Studio, SDK, Java e emulador conforme a versão do Expo. Com um dispositivo ou emulador disponível, use `npm run android`.                                                         |
| iOS        | Use macOS, Xcode e CocoaPods. Use `npm run ios` ou abra `ios/PowerCatraca.xcworkspace` após gerar o projeto e instalar seus pods. Para dispositivo físico, configure a assinatura local no Xcode. |

Quando faltar um projeto nativo, o Expo pode gerá-lo. Para atualizar **um projeto nativo existente**, use `npx expo prebuild --no-clean --platform ios` ou `npx expo prebuild --no-clean --platform android`. Essa opção preserva os diretórios existentes. Após mudar código nativo, plugins ou patches, gere uma nova build. Expo Go não contém o módulo de privacidade do projeto.

Use `npx expo export --platform all` para validar o empacotamento do JavaScript. Uma exportação verifica os bundles. Para validar o binário, compile e abra a build na plataforma de destino.

## O que precisa estar no Git

- `package.json`, `package-lock.json`, `app.json`, `app.config.js`, `eas.json`, configurações de TypeScript, lint, formatação e Jest.
- `src/`, `assets/`, `scripts/`, `modules/`, `patches/`, testes, fixtures sintéticas e workflow do GitHub Actions.
- `AGENTS.md`, documentação, orientações de revisão do projeto e fontes legadas usados para conferir o MOTOR.
- O leitor `src/portal/read-marks-script.cjs` é versionado. Alterações no parser exigem `npm run generate:portal-reader`.

Mantenha arquivos de ambiente, certificados, credenciais, perfis do navegador, capturas autenticadas e artefatos de build fora do Git. Os diretórios nativos, dependências instaladas, cobertura e bundles são reconstruídos no computador novo. A assinatura do iOS feita na máquina anterior precisa ser configurada no Xcode novo. O histórico anterior já contém uma captura antiga do portal. Os testes atuais usam somente dados sintéticos.

## Handoff para uma ferramenta de IA

Abra a raiz do clone, execute `git status --short` e entregue à ferramenta as instruções abaixo.

> Leia o `AGENTS.md`, este guia, `docs/requirements.md`, `docs/mobile-architecture.md` e `docs/privacy-and-security.md`. Use o repositório como fonte de verdade. Antes de editar, verifique o estado do Git e rode `npm run check`. Preserve o MOTOR e o isolamento da WebView. Reaplique mudanças nativas via código versionado e teste em um checkout limpo antes de concluir. Informe quais fluxos foram realmente validados e quais exigem um dispositivo.

Para revisar alterações de integração, consulte também `skills/mobile-security-review/SKILL.md` e `skills/engineering-code-review/SKILL.md`. O guia React Native versionado está em `.agents/skills/vercel-react-native-skills/SKILL.md`. O estado verificado e os limites atuais estão na [Revisão de qualidade](quality-review.md).

## Verificação em dispositivo

- Consultar um dia com marcações e conferir a data, os sentidos de Entrada e Saída e o saldo com a tabela usada.
- Autenticar com a WebView nativa e conferir a aparência do formulário, a imagem, a exibição de senha e o retorno à consulta.
- Reler um dia vazio após aplicar marcações manuais e conferir o aviso, o botão externo e a preservação das marcações.
- Confirmar a virada de dia, a persistência de preferências e o comportamento ao reinstalar ou restaurar backups.
