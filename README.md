# Musikapp — Portal Oficial de Descargas y Actualizaciones

Repositorio público de distribución para **Musikapp** (Android).
- Contiene únicamente la **página web oficial** (desplegada en **Vercel**), el manifiesto `version.json` y los **GitHub Releases** con los instaladores `.apk` firmados.
- El código fuente de la aplicación Android se mantiene separado en el repositorio privado `Dragon-07/musikapp-android`.

## Cómo se publican nuevas versiones (100 % automático)

Al ejecutar `e:\1A\musicApp\publicar_nueva_version.bat`:
1. Compila los 4 APKs firmados (`arm64`, `arm32`, `universal`, `x86_64`).
2. Actualiza automáticamente `version.json` con los nuevos tamaños y hashes SHA-256.
3. Crea el Release en GitHub y sube los 4 APKs automáticamente.
4. Sincroniza el repositorio público (redesplegando Vercel al instante) y respalda el repositorio privado.
5. Todos los celulares con Musikapp reciben el aviso de actualización automáticamente al abrir la app.
