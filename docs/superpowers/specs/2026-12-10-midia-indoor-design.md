# Design Document — App de Mídia Indoor (Android TV & Tablet)

**Data:** 2026-12-10  
**Projeto:** `midia-indoor`  
**Status:** Aprovado (com melhorias técnicas de produção e controle independente por TV)  

---

## 1. Intenção e Motivação (O Porquê)

Construir um sistema próprio de mídia indoor (digital signage) para rodar em **Android TV** e **tablets Android**, permitindo exibir conteúdos e avisos pessoais junto com um resumo automático das notícias do dia, clima e utilitários — tudo gerenciado remotamente pela internet, **de forma independente para cada TV/tablet**, sem pagar mensalidade por tela (substituindo plataformas pagas como Yodeck, OptiSigns e ScreenCloud).

---

## 2. Objetivos, Não-Objetivos e Anti-Objetivos

### Objetivos (v1)
- **Dois lados integrados:**
  1. **App Player (`.apk` Android):** roda em tela cheia na Android TV e em tablets (horizontal na v1), com suporte a controle remoto (D-pad) e toque.
  2. **Painel Web de Controle (`/admin`):** acessível de qualquer lugar pelo navegador (celular ou PC), protegido por login fechado (e-mail/senha sem cadastro público), para configurar cada tela individualmente.
- **Pareamento por código + autenticação segura do Player:**
  - Na primeira abertura, o Player faz **Firebase Anonymous Auth** (`signInAnonymously()`), obtendo um `playerUid` persistente.
  - O Player gera um código curto (6 caracteres) e exibe na tela; o usuário digita o código no Painel Web para vincular `playerUid` à sua conta e nomear a TV/tablet.
- **Controle independente por TV:**
  - Cada tela tem sua **própria configuração isolada** em `devices/{deviceId}` (seus próprios links/pasta do Drive, avisos, feeds RSS, cidade do clima, cotações, QR Code, modo noturno e limite de cache). Alterar uma TV nunca afeta as outras.
  - Botão opcional **"Copiar configurações de outra TV"** no painel para facilitar quando quiser replicar a configuração inicial sem vincular as telas.
- **Conteúdos suportados em rotação tela cheia (v1), com intercalação automática:**
  - **Mídias do Google Drive:** pasta pública e/ou links públicos individuais por TV, baixados via **Google Drive API v3 (`files/{id}?alt=media&key=API_KEY`)** (evita tela de aviso de vírus em arquivos > 100 MB), com **download atômico (`.tmp` + validação de `size`)**, controle por `md5Checksum`/`modifiedTime` e filtro de formato/tamanho unitário (ex.: máx. 150 MB; rejeita `.mkv`/`.mov` com alerta no painel).
  - **Avisos rápidos de texto:** criados direto no painel por TV (título, mensagem, duração e datas opcionais de início/expiração).
  - **Resumo automático das notícias do dia (RSS):** um ou mais feeds RSS por TV, com **extrator de imagem em cascata** (`media:content` → `media:thumbnail` → `enclosure` → primeira `<img>` válida no HTML) e **card tipográfico limpo como fallback** (essencial para Google News RSS).
  - **Clima automático:** cidade configurada por TV via **Open-Meteo** (gratuito, sem chave).
  - **Cotações opcionais:** Dólar, Euro e Bitcoin via **AwesomeAPI** (gratuita, sem chave).
  - **Relógio, data e QR Code:** sobreposição discreta no canto da tela com **pixel shift sutil** a cada 10 minutos (proteção contra burn-in).
- **Intercalação automática:** a cada *N* mídias do Drive (padrão 2, configurável por TV), intercala automaticamente um aviso válido, notícia RSS, clima ou cotação — impedindo que pastas grandes soterrem avisos e notícias.
- **Modo noturno real:** horário configurável por TV aplicando **controle de brilho nativo** (`WindowManager.LayoutParams.screenBrightness` próximo de `0.01`) além de overlay escuro, economizando energia e preservando o painel.
- **Sinalização de conteúdo obsoleto (*Stale Data*):** guarda o timestamp do último fetch; se ficar offline por mais de **6–12h** (clima/cotações) ou **48h** (notícias RSS), omite temporariamente esses cards do loop e mantém apenas as mídias do Drive e avisos válidos.
- **Cache offline inteligente e proteção de armazenamento:**
  - Baixa mídias direto para disco (`CapacitorHttp.downloadFile`) e serve na WebView via `Capacitor.convertFileSrc()` (nunca via Base64).
  - Limpeza automática de arquivos removidos da configuração da TV e teto configurável de cache (padrão 500 MB).
- **Estabilidade 24/7 na WebView:**
  - **Sem crossfade entre vídeos:** desmonta e limpa explicitamente o `<video>` anterior (`pause()`, limpar `src`, `load()`) antes de montar o próximo.
  - `webView.settings.mediaPlaybackRequiresUserGesture = false` no código nativo Android.
  - **Watchdog por slide:** pula automaticamente se o vídeo disparar `error`, `stalled` ou estourar o tempo esperado.
  - **Reload silencioso diário:** `window.location.reload()` agendado uma vez por dia (ex.: 03h30) para zerar vazamentos de RAM da WebView.
- **Monitoramento em tempo real sem estourar cota do Spark:**
  - **Firestore** guarda configurações e cadastro de telas (poucas escritas).
  - **Firebase Realtime Database (RTDB)** guarda apenas presença/telemetria (`online`, `lastSeen`, `lastSync`, `freeStorageMB`, `cacheUsedMB`, `currentSlide`) usando `onDisconnect()` para detecção quase instantânea de queda de energia/internet.
- **Comportamento de quiosque no Android (Android 9+ / `minSdk 28`):**
  - `WakeLock`, modo tela cheia imersivo, `LEANBACK_LAUNCHER` para Android TV.
  - Auto-start no boot compatível com Android 10+: solicitação da permissão **`SYSTEM_ALERT_WINDOW`** ("Sobrepor a outros apps") no setup/menu do Player + declaração opcional como Launcher alternativo (`CATEGORY_HOME`).

### Não-Objetivos (fora da v1)
- Layout dividido em múltiplas zonas simultâneas (v1 é **tudo em tela cheia**, com arquitetura modular para evoluir depois).
- Modo retrato (vertical) para tablets na v1 (foco em horizontal 16:9).
- Recursos comerciais multi-cliente / faturamento / *proof-of-play*.
- Publicação na Google Play Store.
- **Self-update remoto de APK** (`latestApkVersion` + URL no Firestore + botão no menu oculto): mapeado para a **v1.1**.

### Anti-Objetivos
- Lotar o armazenamento de Android TVs de 8 GB (2–5 GB livres) até travar o aparelho.
- Tela preta ou travamento por falta de internet, vídeo corrompido ou vazamento de memória da WebView.
- Estourar a cota diária do Firebase Spark com telemetria frequente no Firestore.
- Exigir edição de código ou reinstalação do `.apk` para alterar conteúdos, avisos, RSS ou clima.

---

## 3. Restrições Técnicas e de Ambiente

- **Armazenamento nas TVs:** Smart TVs Android TV / TV Boxes costumam ter 8–16 GB totais (2–5 GB livres).
- **Custo zero:** Firebase Spark (Firestore + Realtime Database + Auth + Hosting), Open-Meteo, AwesomeAPI, RSS público e Google Drive API v3 (chave gratuita somente leitura configurada uma vez no painel).
- **CORS:** contornado no `.apk` via `CapacitorHttp` nativo (sem servidor proxy pago).
- **Ambiente local:** Node.js/npm + JDK 21 (`D:\Dev\jdk-21`), Android SDK (`D:\Dev\android-sdk`) e todos os caches (`GRADLE_USER_HOME`, `ANDROID_USER_HOME`, `ANDROID_AVD_HOME`) no disco `D:` (preservando o disco `C:`).
- **Android mínimo:** Android 9+ (`minSdk 28`).

---

## 4. Abordagens Consideradas e Escolha

| Abordagem | Resumo | Trade-offs | Decisão |
|---|---|---|---|
| **1. React + TypeScript + Vite + Capacitor (`.apk`) + Firebase Spark (Firestore + RTDB)** | Projeto único gera Painel Web e Player `.apk` com plugins nativos para cache em disco, HTTP sem CORS, WakeLock, brilho nativo, espaço livre e boot Android 10+. | Usa WebView para `<video>` (mitigado com limpeza de decoder, watchdog e reload diário). Em troca: desenvolvimento rápido, preview no navegador do PC, tipos compartilhados e fácil evolução de layout. | **Escolhida** |
| **2. Android 100% Nativo (Kotlin + Compose + ExoPlayer) + Painel Web separado** | Duas codebases e linguagens separadas. | Melhor RAM em TV Boxes muito antigas (1 GB), mas dobra esforço e impede preview do Player no navegador do PC. | Descartada |
| **3. Web pura / PWA em navegador Kiosk de terceiros** | Página web aberta em navegador kiosk. | Bloqueio CORS em RSS/Drive, cache frágil, sem espaço livre real e depende de kiosk pago para boot. | Descartada |

---

## 5. Modelo de Dados e Fluxos

### 5.1 Firestore (Configurações — poucas escritas)
- `users/{ownerUid}`: `{ driveApiKey?: string, createdAt }` (chave gratuita da Google Drive API salva uma vez pelo dono e replicada/autorizada para os dispositivos do dono).
- `pairingCodes/{code}`: `{ deviceId, playerUid, createdAt, expiresAt, pairedBy?: ownerUid }` (temporário para o pareamento).
- `devices/{deviceId}`:
  - Identidade: `{ ownerUid, playerUid, name, createdAt, updatedAt }`
  - `config` (100% independente por TV):
    - `drive`: `{ folderUrl: string, fileLinks: string[], imageDurationSec: number, maxFileSizeMB: number }`
    - `notices`: `Array<{ id, title, body, accentColor?, durationSec, startAt?, expiresAt?, enabled }>`
    - `rss`: `{ enabled: boolean, feeds: string[], maxItems: number, durationSec: number, refreshMinutes: number }`
    - `weather`: `{ enabled: boolean, city: string, lat: number, lon: number, durationSec: number }`
    - `quotes`: `{ enabled: boolean, currencies: string[], durationSec: number }`
    - `overlay`: `{ showClock: boolean, qrEnabled: boolean, qrLabel: string, qrUrl: string }`
    - `playback`: `{ interleaveEvery: number, maxCacheMB: number }`
    - `nightMode`: `{ enabled: boolean, startTime: string, endTime: string, brightness: number }`

### 5.2 Firebase Realtime Database (Status/Presença — zero pressão na cota do Firestore)
- `status/{deviceId}`: `{ online: boolean, lastSeen: serverTimestamp, lastSync: number, freeStorageMB: number, cacheUsedMB: number, currentSlide: string, warnings: string[] }`
- Usa `.info/connected` + `onDisconnect().update({ online: false, lastSeen: serverTimestamp })`.

### 5.3 Regras de Segurança
- **Firestore:**
  - `users/{uid}`: leitura/escrita apenas por `request.auth.uid == uid`.
  - `devices/{deviceId}`: leitura/escrita total por `request.auth.uid == resource.data.ownerUid`; **somente leitura** pelo Player autenticado anonimamente quando `request.auth.uid == resource.data.playerUid`.
  - `pairingCodes/{code}`: criação pelo Player autenticado anonimamente (`request.auth.uid == request.resource.data.playerUid`); leitura/atualização pelo dono autenticado no painel.
- **RTDB:**
  - `status/{deviceId}`: escrita apenas pelo `playerUid` vinculado; leitura pelo `ownerUid`.

---

## 6. O que Fica a Cargo do Construtor

- Identidade visual e tipografia (alto contraste e legibilidade a 3–4 metros na TV; painel responsivo para celular e PC).
- Implementação do plugin nativo Android (`IndoorKioskPlugin`) para: `getFreeStorageMB()`, `setScreenBrightness()`, `canDrawOverlays()` / `requestOverlayPermission()`, `BOOT_COMPLETED` receiver + `AndroidManifest.xml` (`LEANBACK_LAUNCHER`, `CATEGORY_HOME` opcional, `mediaPlaybackRequiresUserGesture = false`).
- Guia passo a passo simples para o usuário criar o projeto Firebase gratuito (Auth + Firestore + RTDB + Hosting) e a chave gratuita da Google Drive API.
