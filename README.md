# Vozora AI

[**Abrir o estúdio de voz**](https://hypezera.github.io/vozora-ai/) · [Arquitetura e evolução](ARQUITETURA.md) · [Licença GPLv3](LICENSE)

Demonstração gratuita de narração neural em português brasileiro. A única voz disponível é Alex. Carregue o perfil privado Alex-HD-Web.json para gerar narrações. Escreva um trecho ou clique em **Usar exemplo** e depois em **Gerar narração**. Ouvir reproduz uma amostra sintetizada previamente. Ritmo natural ajusta a leitura pela pontuação. A onda representa os picos do áudio. Clique nela para navegar. Baixe WAV mono de 24 kHz ou MP3 de 96 kb/s antes de fechar a página.

A primeira geração baixa cerca de 980 MB antes de considerar compressão HTTP. Use um navegador moderno com WebAssembly SIMD e HTTPS. Mesmo poucos segundos de fala podem exigir vários minutos e muita memória. O armazenamento em cache depende de espaço e permissões. Teste um parágrafo antes de enviar um capítulo ao motor. O limite por geração é de 8.000 caracteres de entrada e 15 minutos de áudio. O tempo indicado é estimado.

## Privacidade

O navegador faz a síntese. Texto e áudio ficam na memória da página. Não há conta, telemetria da aplicação, API de voz, servidor de processamento ou coleta para treinamento. GitHub Pages e Hugging Face recebem requisições normais de arquivos, incluindo IP. O perfil de timbre precisa ser selecionado no navegador a cada abertura e fica na memória da aba. Não publicamos as gravações de referência. Identifique narrações como sintéticas e não atribua uma fala gerada à pessoa que forneceu a voz.

O laboratório é um espaço de administração **local** por navegador. As configurações, avaliações, sugestões e correções persistem em localStorage. Evite informações confidenciais nesses campos, especialmente em dispositivos compartilhados. Limpar os dados do site remove essas informações e o cache. Outras páginas sob a mesma origem GitHub Pages podem compartilhar o armazenamento do navegador. Publicar mudanças para todos exige permissão de escrita no repositório. Não existe painel remoto com privilégios.

## Desenvolvimento e publicação

Node 24 e npm. Nenhuma variável de ambiente, banco de dados ou chave de serviço é necessária.

```sh
npm ci
npm run dev
npx tsc
npm run build
npm test
```

Defina PROFILE com o caminho de um perfil autorizado fora do repositório. O teste usa o Chrome instalado, uma origem interceptada pelo Playwright para arquivos de dist e os downloads reais dos pesos. Defina CHANNEL=msedge para Edge ou SITE com a URL da demonstração para testar a publicação. Para atualizar o Pages, gere docs com `npm run build -- --outDir docs`, preserve docs/.nojekyll, valide os arquivos, faça commit e envie para main. A origem do Pages é main /docs. Não coloque segredos nem dados pessoais nesse diretório ou no repositório.

## Licenças e fontes correspondentes

O projeto é distribuído sob [GPLv3](LICENSE), sem garantia. Uso comercial do código é permitido sob as condições da licença, inclusive fornecimento de código correspondente e preservação dos avisos ao redistribuir. A demonstração é gratuita e não comercial. Para oferecer um SaaS comercial, migre antes para uma hospedagem que o permita. Consulte os [limites do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

- [Chatterbox Multilingual](https://github.com/resemble-ai/chatterbox) e [pesos e tokenizer ONNX](https://huggingface.co/onnx-community/chatterbox-multilingual-ONNX/tree/452d3f434aa592098f1eedac9099f33642ab2da5). Licença MIT. A licença do modelo não concede direitos sobre a voz.
- Componentes legados, fora do motor HD • [OpenVoice V2](https://github.com/myshell-ai/OpenVoice) e [conversor ONNX FP16](https://huggingface.co/moonbox-dev/OpenVoiceV2-ONNX/tree/1be2e319a10a88ff2d268eb1ec2977740df729f2) sob [MIT](notices/OpenVoice.txt). A licença do software não concede direitos sobre a identidade do locutor.
- [Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) e [variante ONNX, perfis e tokenizer](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/tree/1939ad2a8e416c0acfeecc08a694d14ef25f2231) sob [Apache 2.0](notices/Apache.txt). Pesos externos. Tokenizer copiado da mesma revisão. A licença do modelo não substitui direitos sobre textos, marcas ou uso de identidade vocal.
- [ePhone 1.0.2](https://github.com/sjmik/ephone-js) com [eSpeak NG](https://github.com/espeak-ng/espeak-ng), GPLv3 ou posterior. [Pacote distribuído](https://registry.npmjs.org/ephone/-/ephone-1.0.2.tgz).
- [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime/tree/v1.22.0) sob [MIT](notices/ORT.txt) e [avisos de terceiros](notices/ORTThirdParty.txt).
- [lamejs 1.2.7](https://github.com/shijinyu/lamejs), [LGPLv3](notices/LGPL.txt) e [avisos](notices/LAME.txt). Para substituir a biblioteca, instale a versão modificada com npm e refaça o build. O código de integração está em engine.ts.
- [React, React DOM, Scheduler e Lucide](notices/UI.md) sob MIT, ISC e termos dos ícones incluídos. Vite, Prettier, TypeScript e Playwright são ferramentas de desenvolvimento sob MIT ou Apache 2.0. Versões e integridade em package-lock.json.

Não foram habilitados serviços pagos. Disponibilidade depende dos limites dos provedores, da rede e do aparelho. Não há garantia de operação contínua.
Veja também o [relatório dos testes de navegador](VALIDACAO.md).



