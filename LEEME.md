# 2048 · Mila Tab5
El juego está completo en `docs/index.html`. No requiere librerías ni cuenta para jugar.

## GitHub Pages
Crea un repositorio dedicado, sube el contenido de este proyecto y selecciona
**Settings → Pages → Deploy from a branch → main → /docs**. GitHub Pages sirve el
juego estático; no guarda récords de distintos dispositivos.

## Récords compartidos con Cloudflare Workers + D1
En `records/`, copia `wrangler.example.toml` a `wrangler.toml`. Usa tu cuenta
Workers y crea D1 con `npx wrangler d1 create mila-2048-records`. Completa el
identificador D1 y comprueba que ALLOWED_ORIGIN coincide con el origen exacto de
GitHub Pages (sin la ruta del repositorio). Configura almacenamiento y secreto:

    npx wrangler d1 execute mila-2048-records --remote --file=schema.sql
    npx wrangler secret put SIGNING_SECRET
    npx wrangler deploy

Para el secreto usa un valor aleatorio de al menos 32 caracteres. No lo subas al
repositorio. Pon la dirección HTTPS pública resultante del Worker en la
constante API de `docs/index.html` y vuelve a publicar la página. Usa solo
alias no sensibles; cualquiera que vea el sitio puede leer el top 10.

Al terminar una partida en línea, se vuelve a ejecutar cada movimiento y se
calcula el puntaje en el servidor en vez de confiar en un número del navegador.
Esto evita puntuaciones inventadas sin una secuencia válida, no impide que un
programa juegue. Una partida solo se registra una vez. Se conserva por separado
el récord individual en el equipo.
