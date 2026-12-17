# Arquitetura e evolução da Vozora

## Fluxo de uma narração

1. O estúdio React em main.tsx mantém o texto fora do armazenamento permanente. A estimativa usa 0,41 segundo por palavra, velocidade e pausas extras. O tempo de execução depende da máquina.
2. text.ts expande abreviações, datas brasileiras, horários, reais, percentuais e números antes de aplicar o dicionário por palavra ou expressão. É uma heurística. Revise telefones, siglas, datas inválidas, concordância e termos estrangeiros no laboratório.
3. O segmentador prioriza frases, vírgulas e espaços, junta saudações curtas para evitar artefatos e limita trechos a 155 caracteres ou 96 em aparelhos que informam até 4 GB. A pausa controlada soma silêncio entre trechos. A pontuação também afeta o modelo.
4. main.tsx envia uma tarefa por vez ao Web Worker engine.ts. O ePhone converte para IPA em pt-BR. tokenizer.json mapeia os símbolos compatíveis. O worker usa a sessão ONNX de um modelo por vez. Cancelar encerra o worker, liberando a sessão. A aplicação não chama speechSynthesis.
5. Os arquivos vêm de uma revisão fixa no Hub. Cache Storage guarda pesos e perfis sob demanda, com verificação SHA-256. Uma entrada divergente é removida. Se faltar cota o navegador poderá baixar novamente. O cache não garante abertura da página sem internet.
6. ONNX Runtime Web usa WebAssembly SIMD com uma thread, sem exigir isolamento entre origens. Aplica-se velocidade na entrada da rede e volume após a inferência. Pequenas rampas suavizam cortes. O encoder MP3 trabalha em blocos e o WAV usa PCM de 16 bits. O gráfico usa picos reais de 20 ms. O resultado anterior de cada posição é descartado ao substituí-lo.
7. Não há sincronização. Só tema, catálogo, configurações, dicionário, histórico e avaliações vão para chaves vz.* no localStorage. Alterações nos controles são locais. Salve versões explicitamente antes de comparar. Cadastros de modelo e dicionário geram versões automaticamente. Restaurar cria outra versão sem apagar o histórico. Para adotar uma mudança global, altere os padrões nas fontes, teste com armazenamento limpo, revise e publique. Configurações salvas em navegadores antigos prevalecem.

## Decisão de motor

| Opção | Decisão e evidência |
|---|---|
| Piper / VITS | Candidatos para aparelhos limitados. O [catálogo consultado](https://huggingface.co/4-alokk/piper-voices) traz opções masculinas brasileiras de cerca de 64 MB. Licenças devem ser verificadas voz a voz. Não foram distribuídas nem comparadas em escuta direta. |
| [Kokoro ONNX](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | Uma rede quantizada de 92.361.116 bytes atende aos dois perfis de 522.240 bytes cada. Dora e Alex passaram pela geração e escuta em português. Não foi estabelecida equivalência com os pesos de precisão completa. |
| Fonemização | O pacote phonemizer 1.2.1 testado aceitou apenas identificadores ingleses. ePhone com o pacote roa reconheceu pt-BR. |
| [WebGPU](https://onnxruntime.ai/docs/tutorials/web/ep-webgpu.html) | Experimento futuro. Comparar cobertura de operadores, inicialização, memória e tempo total contra WASM antes de habilitar. Sem aceleração GPU nesta versão. |

A implementação usa TypeScript e CSS responsivo sem framework de estilos. O motor fica separado da tela pelo protocolo de mensagens. Uma entrada contém voz, trechos, velocidade, volume e pausa. Saídas contêm progresso por etapa, erro ou dois blobs, duração e picos. Um novo motor pode reutilizar esse contrato substituindo a implementação do worker. Para adicionar Piper, implemente seu fonemizador e seus tensores em módulo próprio, além de uma chave de motor no catálogo. Não carregue um Piper como se fosse Kokoro.

## Admissão de novos modelos

O formulário aceita apenas o contrato Kokoro atual. Verifique a origem, consentimento e permissão de redistribuição. Use HTTPS com CORS, URL imutável e SHA-256 de cada arquivo, conferido por fonte independente. Limite de 180 MB por arquivo. A entrada exige input_ids int64 [1,N], style float32 [1,256], speed float32 [1], mesmo vocabulário e primeira saída mono float32 de 24 kHz. O perfil binário deve ter 510 linhas de 256 floats. O teste de compatibilidade ocorre ao gerar. Para comparar revisões, mantenha o nome da voz, altere a versão, salve A antes de adicionar B e confira o nome efetivamente mostrado em A. Para reverter, restaure a versão anterior. Perfis diferentes não equivalem a um botão de expressividade. Este contrato não oferece um controle independente de variação vocal.

## Avaliação e treinamento

Use o mesmo texto, volume e dispositivo para A e B. Gere novamente os dois lados após editar o texto ou ajustes. Registre notas de 0 a 10 nos seis critérios e descreva exemplos de falhas, identificando a versão e o ajuste na sugestão. A média resume cada registro. Investigue primeiro as menores notas individuais. Correções de grafia, pausas, ritmo e perfil não modificam pesos.

Conjunto de regressão sugerido, sem conteúdo de usuários:

- Olá! Seja bem-vindo à Vozora.
- A Dra. Ana pagou R$ 21,50 em 01/05/2026, às 14:30.
- Você vem hoje? Que notícia boa! Eu não esperava por isso…
- O sabiá pousou no pé de jabuticaba, perto do portão azul.

Para ajuste fino futuro, crie um projeto de treinamento isolado com gravações autorizadas, identificação da licença, escopo de consentimento para voz sintética, prazo e mecanismo de revogação. Separe conjuntos de treino, validação e teste. Use somente capacidade gratuita confirmada, registre origem, métricas, pesos e hashes, exporte ONNX e reavalie antes de promover. Nenhum pipeline de gravação ou treinamento está ligado ao estúdio. Não há inserção artificial de respirações.

## Disponibilidade e custo

A publicação é estática. Uma instância do navegador busca o site no Pages e o modelo no Hub. Não há serviço local, túnel, fila central, chave paga ou dependência de outro aplicativo. Os limites de banda e disponibilidade dos provedores permanecem. O uso simultâneo de vários visitantes não consome CPU do proprietário.

A [documentação do Hugging Face Spaces](https://huggingface.co/docs/hub/spaces-overview) indica que criar Spaces de computação exige plano pago, mesmo havendo hardware CPU Basic sem tarifa horária. Um Space estático não resolve inferência remota. Por isso não foi ativada nuvem. Caso surja capacidade gratuita sem cobrança automática, exigir escolha explícita antes de transmitir o texto, fila limitada, expiração, cancelamento e descarte ao entregar. Não contornar suspensão por inatividade.

Recursos de restauração, transcrição, dublagem e afins ficam fora desta versão. Cada ferramenta futura poderá ter carregamento independente e worker próprio.
