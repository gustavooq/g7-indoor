# Configuração do Firebase (Plano Spark — Gratuito) e Google Drive API

## 1. Criar o projeto Firebase (sem cartão de crédito)
1. Acesse [console.firebase.google.com](https://console.firebase.google.com) e crie um projeto (ex.: `midia-indoor`).
2. **Authentication** → *Sign-in method*:
   - Ative **E-mail/senha** (usado no Painel Web `/admin`).
   - Em *Users*, clique em **Add user** e crie seu e-mail e senha de administrador (o painel não permite cadastro público).
   - Ative também **Anônimo (Anonymous)** (usado automaticamente pelo App Player nas TVs para autenticar nas regras de segurança).
3. **Firestore Database** → *Criar banco de dados* (modo produção) → publique as regras de `firestore.rules`.
4. **Realtime Database** → *Criar banco de dados* → publique as regras de `database.rules.json` (usado só para status online/offline das TVs).
5. **Configurações do Projeto** → *Seus aplicativos* → adicione um app **Web** e copie as chaves para um arquivo `.env` na raiz do projeto (usando `.env.example` como modelo).

## 2. Chave gratuita da Google Drive API (para pastas e vídeos > 100 MB)
1. No [Google Cloud Console](https://console.cloud.google.com) (selecione o mesmo projeto Firebase), vá em **APIs e Serviços → Biblioteca** e ative a **Google Drive API**.
2. Vá em **Credenciais → Criar credenciais → Chave de API** (pode restringir a chave apenas para a Google Drive API).
3. Cole essa chave no Painel Web em **Configurações (ícone de engrenagem)** — ela é salva com segurança e enviada automaticamente para suas TVs.
4. No Google Drive, compartilhe a pasta ou arquivos como **"Qualquer pessoa com o link (Leitor)"**.

## 3. Publicar o Painel Web (grátis) e gerar o `.apk`
```powershell
npm run build
npx firebase-tools deploy --only hosting
npm run android:apk
```
O `.apk` ficará em `android\app\build\outputs\apk\debug\app-debug.apk`.
