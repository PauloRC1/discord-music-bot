# Shreka Bot

Bot de musica para Discord usando `discord.js`, `Shoukaku` e `Lavalink`.

Este guia foi escrito para qualquer pessoa conseguir clonar o projeto, configurar as chaves e colocar o bot para funcionar do zero.
Funcionando certinho em 18/03/26
Aproveite jovem gafanhoto

## O que o bot tem

- `/play` para tocar ou adicionar musica na fila
- `/pause`, `/resume`, `/skip`, `/stop`
- `/queue`, `/nowplaying`, `/q`, `/np`
- `/clear`, `/shuffle`, `/remove`
- `/loop`, `/volume`, `/seek`
- `/help`, `/status`, `/history`
- `/favorite add|list|play|remove`
- `/playlist list|show|load|random`
- botoes no embed de `Now Playing`
- auto leave quando o canal fica vazio por 2 minutos

## Requisitos

Antes de começar, instale:

- [Node.js](https://nodejs.org/) 22 ou superior
- [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Git

No Windows, confirme no terminal:

```powershell
node -v
npm -v
docker --version
git --version
```

## Passo 1: clonar o projeto

```powershell
git clone SEU_REPOSITORIO_AQUI
cd Shreka_Bot
```

Depois instale as dependencias:

```powershell
npm install
```

## Passo 2: criar a aplicacao no Discord Developer Portal

1. Acesse: <https://discord.com/developers/applications>
2. Clique em `New Application`
3. Dê um nome para o bot
4. Entre na aba `Bot`
5. Clique em `Add Bot`
6. Copie o `Token`
7. Copie o `Application ID` na aba `General Information`

Esses valores vao virar:

- `DISCORD_TOKEN`
- `CLIENT_ID`

## Passo 3: convidar o bot para o servidor

1. No portal do Discord, abra `OAuth2` > `URL Generator`
2. Em `Scopes`, marque:
   - `bot`
   - `applications.commands`
3. Em `Bot Permissions`, marque pelo menos:
   - `View Channels`
   - `Send Messages`
   - `Connect`
   - `Speak`
   - `Use Slash Commands`
4. Abra o link gerado e convide o bot para o seu servidor

## Passo 4: pegar o GUILD_ID do servidor

1. No Discord, ative `Modo Desenvolvedor`
   - `Configuracoes` > `Avancado` > `Modo Desenvolvedor`
2. Clique com o botao direito no seu servidor
3. Clique em `Copiar ID do servidor`

Esse valor vai virar:

- `GUILD_ID`

## Passo 5: criar as credenciais do Spotify

O bot usa Spotify apenas para ler metadados de links de faixa. Ele nao toca audio oficial do Spotify.

1. Acesse: <https://developer.spotify.com/dashboard>
2. Faça login
3. Crie um app novo
4. Copie:
   - `Client ID`
   - `Client Secret`

Esses valores vao virar:

- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`

## Passo 6: configurar o arquivo `.env`

Copie o exemplo:

```powershell
Copy-Item .env.example .env
```

Abra o `.env` e preencha:

```env
DISCORD_TOKEN=COLE_SEU_TOKEN_AQUI
CLIENT_ID=COLE_SEU_CLIENT_ID_AQUI
GUILD_ID=COLE_SEU_GUILD_ID_AQUI

LAVALINK_HOST=localhost
LAVALINK_PORT=2333
LAVALINK_PASSWORD=youshallnotpass
LAVALINK_SECURE=false

SPOTIFY_CLIENT_ID=COLE_SEU_SPOTIFY_CLIENT_ID_AQUI
SPOTIFY_CLIENT_SECRET=COLE_SEU_SPOTIFY_CLIENT_SECRET_AQUI
```

## Passo 7: entender o Lavalink

O projeto usa Lavalink para tocar audio. Ele sobe em Docker com o arquivo:

- `docker-compose.yml`

E a configuracao do servidor fica em:

- `application.yml`

Voce nao precisa instalar Java manualmente porque o container do Docker ja cuida disso.

## Passo 8: registrar os slash commands

Antes de iniciar o bot, registre os comandos no Discord:

```powershell
.\registrar-comandos.bat
```

Ou manualmente:

```powershell
npm run build
node dist/registerCommands.js
```

## Passo 9: iniciar o bot

Modo mais facil no Windows:

```powershell
.\iniciar-bot.bat
```

Esse `.bat`:

1. sobe o Lavalink no Docker
2. espera alguns segundos
3. inicia o bot compilado

Se quiser fazer manualmente:

```powershell
docker compose up -d
npm run build
node dist/index.js
```

## Passo 10: parar o Lavalink

No Windows:

```powershell
.\parar-lavalink.bat
```

Ou manualmente:

```powershell
docker compose down
```

## Primeiro teste recomendado

Depois que o bot ficar online, teste nesta ordem:

1. `/help`
2. `/join`
3. `/play query: algum nome de musica`
4. `/play query: outra musica`
5. `/queue`
6. `/nowplaying`
7. `/pause`
8. `/resume`
9. `/skip`
10. `/volume percent: 50`
11. `/shuffle`
12. `/loop mode: track`
13. `/loop mode: off`
14. `/clear`
15. `/stop`

## Todos os comandos

### Basicos

- `/help`
- `/status`
- `/ping`

### Voz e reproducao

- `/join`
- `/leave`
- `/play query:<nome-ou-url>`
- `/pause`
- `/resume`
- `/skip`
- `/stop`
- `/seek seconds:<numero>`
- `/volume percent:<0-200>`

### Fila

- `/queue`
- `/q`
- `/nowplaying`
- `/np`
- `/clear`
- `/shuffle`
- `/remove position:<numero>`
- `/loop mode:<off|track|queue>`
- `/history`

### Favoritos

- `/favorite add`
- `/favorite list`
- `/favorite play position:<numero>`
- `/favorite remove position:<numero>`

### Playlists locais

- `/playlist list`
- `/playlist show name:<nome>`
- `/playlist load name:<nome>`
- `/playlist random name:<nome>`

## Como funcionam as playlists locais

As playlists locais ficam dentro da pasta:

- `playlists/`

Exemplo:

```json
{
  "tracks": [
    "Daft Punk One More Time",
    "Coldplay Viva La Vida",
    "The Weeknd Blinding Lights"
  ]
}
```

O nome do arquivo vira o nome da playlist.

Exemplo:

- arquivo: `playlists/exemplo.json`
- comando: `/playlist load name:exemplo`

Ja existe uma playlist de exemplo no projeto:

- `playlists/exemplo.json`

## Onde ficam os favoritos

Os favoritos sao salvos automaticamente em:

- `data/favorites.json`

Essa pasta esta ignorada no Git.

## Scripts uteis

### NPM

```powershell
npm run build
npm run start
npm run register:commands
```

### BAT

```powershell
.\registrar-comandos.bat
.\iniciar-bot.bat
.\parar-lavalink.bat
```

## Estrutura principal do projeto

- `src/index.ts`: bootstrap do bot
- `src/registerCommands.ts`: registro dos slash commands
- `src/events/interactionCreate.ts`: comandos principais
- `src/events/extraInteractions.ts`: recursos extras, favoritos, playlists e status
- `src/events/voiceStateUpdate.ts`: auto leave
- `src/core/embeds.ts`: embeds e botoes
- `src/music/queue/`: gerenciamento de fila
- `src/music/services/`: integracoes e persistencia
- `application.yml`: configuracao do Lavalink
- `docker-compose.yml`: sobe o Lavalink no Docker

## Solucao de problemas

### O bot fica offline

Confira:

- se o `.env` foi preenchido corretamente
- se o token do Discord esta valido
- se o `CLIENT_ID` e o `GUILD_ID` estao certos

### O bot nao toca nada

Confira:

- se o Lavalink subiu no Docker
- se a janela do bot mostra `Node conectado: local`
- se o bot tem permissao para entrar e falar no canal

### Os comandos nao aparecem

Rode de novo:

```powershell
.\registrar-comandos.bat
```

Se necessario, reinicie o bot.

### O bot entra no canal e sai depois

Isso pode ser o auto leave:

- se nao tiver ninguem no canal por 2 minutos, ele sai sozinho

## Seguranca

Nunca suba para o GitHub:

- `.env`
- tokens do Discord
- chaves do Spotify

O projeto ja inclui:

- `.gitignore`
- `.env.example`

Se voce ja usou credenciais reais localmente, o ideal e girar:

- `DISCORD_TOKEN`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`

## Publicando no Git

Depois de configurar tudo:

```powershell
git init
git add .
git commit -m "Initial commit"
```

Se quiser conectar a um repositorio remoto:

```powershell
git remote add origin URL_DO_SEU_REPOSITORIO
git branch -M main
git push -u origin main
```
