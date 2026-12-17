# Validação da Alex HD 1.3
- No primeiro ensaio do motor HD em Chrome, a síntese neural com downloads reais e perfil local levou 554 s. WAV de 4,26 s e MP3 de 4,32 s decodificados com RMS 0,114 e 0,107. O tempo inclui preparação dos pesos. A saída foi ouvida.
- A segunda execução sem rede foi interrompida pela troca do pacote durante o teste. A persistência de cache em uma nova aba ainda precisa de validação.
- Após o ensaio, agrupamos frases, adicionamos ajustes de ritmo e reaproveitamento em memória de até oito trechos no worker. Com o WAV do navegador, o pós-processamento produziu sinal finito de 4,72, 4,02 e 3,49 segundos nas velocidades 0,85, 1 e 1,15. Compilação e verificação TypeScript passaram.
- A prévia vem da versão HD local. A pergunta isolada, nomes próprios, palavras estrangeiras e trechos longos podem variar. O resultado do navegador pode diferir da prévia. O uso em aparelhos móveis físicos ainda precisa de validação.
