# Chave do Google Maps / Navegação (Android)

A chave **não fica mais no repositório** (ela estava exposta no GitHub desde jul/2025).

- Nome da variável: `GOOGLE_MAPS_ANDROID_API_KEY`
- Onde ela entra: `android/app/build.gradle` lê a variável e preenche o placeholder `${GOOGLE_MAPS_API_KEY}` do `AndroidManifest.xml`. `app.config.ts` usa a mesma variável quando o app é gerado por prebuild.
- Build de produção (EAS): criar a variável no projeto, ambiente **production**, visibilidade **Sensitive/Secret** (expo.dev → projeto → Environment variables). Sem ela, o build de release **falha de propósito** para não publicar um app com mapa em branco.
- Build local: definir `GOOGLE_MAPS_ANDROID_API_KEY` no ambiente ou em `~/.gradle/gradle.properties`.

## Chave usada

No Google Cloud (projeto `cogent-spring-438620-i4`): **Zippy App Android - Maps e Navegacao**.

- APIs liberadas: Maps SDK for Android e Navigation SDK.
- Restrita ao pacote `com.zippy.zippyboy` e aos SHA-1 do Google Play (assinatura do app) e da keystore de upload do EAS.

O backend usa outra chave (**Zippy Backend - Geocoding**, só Geocoding API) na variável `Google__MapsApiKey` do Render.

## Trocar de chave ou de projeto do Google Cloud

Não precisa mudar código. Gerar a chave nova, atualizar a variável no EAS e fazer um build novo (a chave vai embutida no app), e atualizar `Google__MapsApiKey` no Render (sem build).
