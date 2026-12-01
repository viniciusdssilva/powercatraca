# Revisão da primeira implementação móvel

Escopo: domínio móvel, tela de jornada, navegação, configuração e testes novos.
Referências aplicadas: skills locais de revisão de engenharia e segurança,
orientações Expo SDK 58, Vercel React Native e princípios MASVS/MASTG.

## Correções realizadas na revisão

- Preservação literal do motor comprovada pelo SHA-256 aprovado no restart.
  A inicialização npm e o script de exportação iOS verificam o hash antes de executar.
- Parser bloqueia horários inválidos, inversões e pares F1 malformados antes
  de substituir o estado. Duplicatas e quantidade ímpar continuam permitidas.
- Evolução do saldo considera apenas as marcações anteriores a cada minuto,
  como `buildChartSeries` do legado, inclusive em jornadas encerradas.
- Troca de dia limpa marcações e rascunho, inclusive ao retornar do segundo plano.
- Uso da opção atual `headerLargeTitleEnabled`, sem suprimir regra de depreciação.
- Timers e listener de ciclo de vida são removidos na desmontagem.

## Segurança: cobertura real

O código novo não introduz rede, logging de dados, armazenamento persistente,
credenciais ou ponte WebView. Isso não certifica a segurança do aplicativo inteiro.
Nenhuma vulnerabilidade do portal foi inferida a partir da indisponibilidade de rede.
Autenticação, cookies, isolamento WebView, logout, backups e TLS em execução
não foram revisados em dispositivo e bloqueiam a conclusão da integração.
O comportamento de snapshots não está garantido pelo uso de AppState.

## Verificações

Os testes diferenciais cobrem seis conjuntos de marcações por tabela, todos os
minutos da faixa para jornadas abertas e oito durações de projeção, contra a
função histórica `rodaCatraca`. Não reproduzem os milhões de comparações
históricas mencionadas no restart e não constituem prova formal.

A exportação Metro/Hermes para iOS terminou com sucesso. Isso valida o
empacotamento JavaScript, não uma compilação Xcode nem execução no iOS.
O check de dependências local informou versões atualizadas com advertência
de confiabilidade reduzida em modo offline. Auditoria de advisories atualizada
e teste em dispositivo permanecem pendentes.

Não houve publicação, build remoto nem envio às lojas.
