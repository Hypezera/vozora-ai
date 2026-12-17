# Alex HD 1.3
A aplicação estática abre um Web Worker dedicado à inferência. Cancelar encerra o worker e libera suas sessões. Nenhuma gravação ou perfil é hospedado pelo projeto. O perfil privado AlexHD-1 contém três conjuntos de referências codificadas e curvas de entonação ajustadas separadamente. Não aceite perfis de fontes desconhecidas.

1. text.ts normaliza datas, números, abreviações e algumas grafias frequentes. O dicionário do laboratório permite testar outras leituras. Frases do mesmo parágrafo permanecem juntas até o limite de contexto.
2. hd.ts verifica o SHA-256 de cada arquivo com hd-models.json, tenta guardar os pesos no Cache Storage e cria sessões ONNX em WebAssembly. A variante Q4 do modelo de linguagem recebe o texto em português com o tokenizer BPE e as referências locais. O decodificador converte os tokens acústicos em PCM. A escolha entre sequências de amostragem muda a interpretação.
3. ritmo.ts estima regiões de fala por energia, associa pausas à pontuação, aplica contornos limitados em finais de frase e procura períodos semelhantes para estender vogais. O controle de velocidade usa sobreposição de janelas com correlação. Essas heurísticas podem errar o alinhamento.
4. engine.ts monta WAV e MP3 mono e picos para o player. main.tsx mantém o perfil em memória. O laboratório salva avaliações e configurações locais. Nada disso atualiza os pesos da rede.

Para trocar de motor, adapte a interface de prepare e speak, o formato de perfil, a frequência de amostragem e os testes. Verifique procedência, licença, permissões da voz, consumo de memória e qualidade antes de distribuir. Os arquivos antigos de conversão de timbre e tokenização do Kokoro não entram no pacote HD.
