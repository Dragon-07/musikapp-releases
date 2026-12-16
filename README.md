# Musikapp — Portal Oficial de Descargas y Actualizaciones

Repositorio público de distribución para **Musikapp** (Android).
- Contiene únicamente la **página web oficial** (desplegada en **Vercel**), el manifiesto `version.json` y los **GitHub Releases** con los instaladores `.apk` firmados.
- El código fuente de la aplicación Android se mantiene separado en un repositorio privado.

## Cómo publicar una nueva versión

1. Desde tu PC, ejecuta `e:\1A\musicApp\publicar_nueva_version.bat`.
2. Crea un nuevo Release en `https://github.com/Dragon-07/musikapp-releases/releases/new` con el tag de la versión (ej. `v2.4.0`) y arrastra los 4 APKs de `e:\1A\musicApp\APK_PARA_INSTALAR\Release_GitHub\`.
3. Haz `git add version.json && git commit -m "Release vX.Y.Z" && git push` en esta carpeta.
4. En segundos, Vercel actualizará la página web y todos los celulares con Musikapp recibirán el aviso de actualización automáticamente.
