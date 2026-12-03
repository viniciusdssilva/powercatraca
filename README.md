# PowerCatraca

Aplicativo Expo para calcular a jornada com marcações manuais ou consultadas no CEDSERJ. O cálculo e o armazenamento da jornada são locais.

## Teste e desenvolvimento

Use Node.js 24 e Git. Instale as versões do lockfile e rode a mesma verificação executada no CI.

```bash
npm ci
npm run check
```

A tela interna do CEDSERJ exige uma build nativa do próprio app. Em desenvolvimento, use `npm run ios` ou `npm run android` para compilar no respectivo SDK. Se já houver projetos nativos com configurações locais, use `npx expo prebuild --no-clean` para atualizá-los sem recriar os diretórios.

Para a interface web, use `npm run web`. Em macOS ou Windows, `npm run web:cedserj` habilita a consulta local com um perfil dedicado do Microsoft Edge. O fluxo web comum depende das permissões de acesso que o portal oferece ao navegador.

## Documentação

- [Retomada em outro computador ou ferramenta de IA](docs/retomada.md)
- [Requisitos funcionais](docs/requirements.md)
- [Revisão de qualidade e segurança](docs/quality-review.md)
- [Privacidade e segurança](docs/privacy-and-security.md)
- [Arquitetura móvel](docs/mobile-architecture.md)
