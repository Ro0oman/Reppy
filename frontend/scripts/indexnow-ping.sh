#!/bin/sh
# Se ejecuta al arrancar el contenedor de nginx (/docker-entrypoint.d). Espera, en
# segundo plano, a que la web pública sirva ESTA versión y entonces avisa a
# IndexNow de las URL que han cambiado (las calcula indexnow-payload.js). Si nunca
# llega a servirla (un despliegue de prueba, por ejemplo) no avisa de nada.
PAYLOAD=/etc/reppy/indexnow.json
SITE=https://reppy.romandev.app
DONE=/var/tmp/indexnow-done

[ -f "$PAYLOAD" ] || exit 0
[ -f "$DONE" ] && exit 0
grep -q '"urlList":\[\]' "$PAYLOAD" && exit 0

(
  i=0
  while [ "$i" -lt 40 ]; do
    sleep 15
    if curl -fsS -m 10 "$SITE/sitemap-pages.xml" | cmp -s - /usr/share/nginx/html/sitemap-pages.xml \
      && curl -fsS -m 10 "$SITE/sitemap-blog.xml" | cmp -s - /usr/share/nginx/html/sitemap-blog.xml; then
      code=$(curl -s -m 20 -o /dev/null -w '%{http_code}' -X POST \
        -H 'Content-Type: application/json; charset=utf-8' \
        --data-binary "@$PAYLOAD" https://api.indexnow.org/indexnow)
      echo "[IndexNow] aviso enviado: HTTP $code"
      touch "$DONE"
      exit 0
    fi
    i=$((i + 1))
  done
  echo "[IndexNow] la web no ha llegado a servir esta versión: sin aviso"
) &
