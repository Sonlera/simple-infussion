# PerfuCalc · Publicar en GitHub Pages

13/12/2026

Guía para publicar la app en una dirección propia con https, que es lo que hace falta para instalarla y usarla sin conexión.

El repositorio git local ya está creado y la publicación automática ya está configurada (`.github/workflows/publicar.yml`). Faltan los pasos que solo puedes dar tú.

> El repositorio y la dirección conservan el nombre antiguo (`simple-infussion`) para no romper la app ya instalada.

## 1. Crear la cuenta de GitHub

1. Entra en https://github.com/signup y crea la cuenta. La contraseña y el código de verificación los pones tú.
2. **Elige bien el nombre de usuario:** formará parte de la dirección de la app (`https://USUARIO.github.io/simple-infussion/`). Mejor algo neutro y profesional.
3. Activa la verificación en dos pasos (Settings → Password and authentication). Protege la app: quien entre en la cuenta podría cambiar los cálculos.
4. Oculta tu correo en los cambios públicos: Settings → Emails → marca «Keep my email addresses private». GitHub te da una dirección del tipo `12345678+USUARIO@users.noreply.github.com`. **Pásamela**: la usaré como autor de los cambios, para que tu correo no aparezca en el historial público.

## 2. Crear el repositorio

1. Arriba a la derecha, «+» → «New repository».
2. Nombre: `simple-infussion`.
3. Visibilidad: **Public**. Las páginas gratuitas de GitHub solo funcionan con repositorios públicos. Se verán el código y los documentos de `docs/` (requisitos, módulo de hiponatremia, arquitectura); ninguno contiene datos de pacientes.
4. No marques «Add a README» ni ninguna otra casilla: el repositorio tiene que estar vacío.
5. Pulsa «Create repository».

## 3. Activar GitHub Pages

En el repositorio: Settings → Pages → «Build and deployment» → Source: **GitHub Actions**.

## 4. Conectar este ordenador con tu cuenta

En la Terminal de tu Mac (la de la app de Claude sirve):

```bash
gh auth login
```

Responde: GitHub.com → HTTPS → «Login with a web browser». Copia el código que aparece, pulsa Intro y autoriza en el navegador. Así el Mac puede subir cambios sin guardar tu contraseña en ningún archivo.

## 5. Subir la app

Dime tu nombre de usuario y la dirección `noreply` del paso 1. Yo pondré esa dirección como autor, conectaré el repositorio y subiré los archivos. GitHub publicará la app en uno o dos minutos en:

`https://USUARIO.github.io/simple-infussion/`

En el repositorio, la pestaña «Actions» muestra cada publicación con una marca verde cuando termina bien.

## 6. Comprobar e instalar

1. Abre `https://USUARIO.github.io/simple-infussion/pruebas/` y comprueba que pone **189 / 189**.
2. **iPhone:** abre la dirección en Safari → Compartir → «Añadir a pantalla de inicio».
3. **Android:** en Chrome, menú → «Instalar aplicación».
4. Abre la app una vez con conexión y espera a que el pie diga «disponible sin conexión». Después pon el móvil en modo avión y comprueba que abre y calcula.

## Cómo se actualiza a partir de ahora

Cada cambio que subamos se publica solo. Las apps instaladas lo descargan la siguiente vez que tengan conexión y muestran el aviso «Hay una versión nueva» con el botón «Actualizar». Nunca cambian solas a mitad de un cálculo.
