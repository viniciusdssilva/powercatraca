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

## Revisão de paridade com o RC7

- **Alta, corrigida.** O domínio móvel perdia os saldos de cada cartão e o
  fallback de Crédito máximo para o fim da faixa. Foi restabelecida a regra
  efetivamente usada nos cartões do RC7. A projeção Completa continua
  sem horário quando a jornada não cabe na faixa da tabela ativa.
- **Média, corrigida.** F1 voltou para saídas com retorno. O editor de tabelas
  valida os seis campos, aplica predefinições equivalentes imediatamente e
  mantém os resultados na tabela ativa enquanto o rascunho é inválido.
- **Cobertura.** Além do hash da função protegida, as comparações usam o fonte
  RC7, o bookmarklet distribuído e o motor histórico. Os testes com cenários
  sintéticos cobrem as cinco predefinições e duas tabelas personalizadas.
  A validação de interface automatizada usa controles simulados.
- **Segurança e limitações.** A leitura do HTML salvo, o truncamento dos
  segundos e a rejeição de mensagens de outra origem, data ou sequência foram
  testados. A WebView iOS usa um armazenamento efêmero, separa cookies da
  camada de cálculo e é desmontada ao limpar a sessão local. Ainda faltam
  verificar o fluxo autenticado real, a retenção de cookies no uso contínuo e
  o comportamento de privacidade em dispositivos antes de disponibilizar o app.
