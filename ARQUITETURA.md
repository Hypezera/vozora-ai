# Arquitetura e evolução da Vozora

## Alex Web 2

O estúdio público possui uma única voz. Configurações salvas anteriormente continuam oferecendo ajustes de pronúncia e parâmetros, sempre com o perfil atual. O laboratório permite comparar configurações locais. O cadastro de modelos externos está desativado nesta edição.

- main.tsx mantém o texto em memória e envia os trechos ao worker. text.ts expande números e datas em português, aplica correções e divide a entrada. Nenhum texto é enviado ao servidor.
- engine.ts carrega dois modelos ONNX em WebAssembly. Os downloads sob demanda têm verificação SHA-256 e cache do navegador. Cancelar encerra a tarefa e libera as sessões. A execução depende da memória e do suporte do aparelho.
- ePhone gera fonemas em português brasileiro. Kokoro quantizado produz a fala intermediária a 24 kHz. timbre.ts reamostra o sinal e calcula o espectrograma com janela de Hann, FFT de 1.024 pontos e avanço de 256 amostras. OpenVoice aplica o timbre personalizado a cada trecho antes da reprodução.
- O arquivo JSON local, fora do repositório, contém duas representações numéricas de 256 componentes, para a voz de origem e o timbre autorizado de destino. Não há MP3 de referência no repositório. A prévia estática é uma narração sintética. O visitante precisa fornecer o arquivo autorizado na aba. O conteúdo do perfil não vai ao servidor.
- ritmo.ts trata as bordas silenciosas, o espaçamento e a curva final de perguntas e afirmações. O resultado é exportado em WAV mono de 16 bits a 22,05 kHz ou MP3 a 96 kb/s. O gráfico mostra picos de 20 ms.
- Os modelos são pré-treinados. O motor HD de uso local é separado e tem outros requisitos de hardware. Não há servidor de síntese nem atualização automática de pesos.
- A revisão de pesos e as licenças estão no README. Para trocar de modelo, valide o vocabulário, tensores e taxa de amostragem, gere um perfil compatível, atualize os hashes, execute os testes e revise a pronúncia antes de publicar.
 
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

