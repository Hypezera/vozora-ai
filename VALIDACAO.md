# Validação da Alex Web 2

Chrome em Windows com a interface compilada e downloads reais dos pesos. A prévia foi reproduzida antes da geração. A primeira síntese demorou 45,4 segundos no teste local. Para “Café?” em perfil móvel simulado de 390 × 844 com requisições ao Hub bloqueadas após o primeiro download, foram 7,2 segundos. O script verificou cancelamento, duração, energia, decodificação dos dois formatos e ausência de rolagem horizontal. A escuta de uma pergunta isolada e outra em contexto não garante pronúncia perfeita em outras frases.

Execute npm test após npm run build. Defina SITE para testar o endereço público. Estes tempos são de uma máquina específica.

## Histórico anterior à troca de voz

# Validação da demonstração

Teste em Windows com Chrome e Edge em perfis temporários, sem servidor de áudio. O Chrome leu os arquivos do build via interceptação Playwright e obteve o modelo real pela rede. O Edge acessou o GitHub Pages por HTTPS em sessão limpa. Nenhuma resposta de inferência foi simulada.

Texto de teste — “Olá! Seja bem-vindo à Vozora. Hoje, vamos transformar as suas ideias em voz.”

| Execução | Tempo até decodificar os dois arquivos | WAV | MP3 |
|---|---:|---:|---:|
| Chrome · Dora inicial | 27,4 s | 5,475 s | 5,544 s |
| Chrome · Alex com sessão ativa | 15,6 s | 5,575 s | 5,640 s |
| Chrome · Dora após cancelar, com rede desativada e arquivos estáticos interceptados | 12,1 s | 3,500 s | 3,552 s |
| Edge · Dora inicial no site público | 27,5 s | 5,475 s | 5,544 s |
| Edge · Alex no site público | 16,1 s | 5,575 s | 5,640 s |
| Edge · Dora com solicitações ao Hub bloqueadas | 12,0 s | 3,500 s | 3,552 s |

Na terceira execução de cada navegador, velocidade 1,55×, pausa extra zero e volume 5%. O RMS do WAV de Dora passou de 0,0652 para 0,00313. As durações MP3 incluem preenchimento do encoder. São medições pontuais na mesma máquina, sem promessa de desempenho. O teste decodificou cada formato, verificou energia, duração e movimento do player, cancelou tarefas, gerou A e B, gravou notas de teste em perfil descartável e restaurou o dicionário. O teste do segmentador cobriu 8.000 caracteres sem gerar o áudio completo desse volume.

A escuta detectou ruído fonético ao sintetizar uma saudação isolada. Juntar trechos muito curtos melhorou essa frase nas duas vozes. A amostra é pequena e não valida toda a pronúncia brasileira. Nenhuma pontuação de qualidade artificial foi pré-carregada.

A tela de 390 × 844 foi simulada e conferida também em tema escuro. Falta aferir dispositivos físicos distintos, pico de memória por plataforma, capítulos completos e disponibilidade durante desligamento real do computador do proprietário. A página usa apenas recursos públicos e não tem endereço localhost na cadeia de inferência.
