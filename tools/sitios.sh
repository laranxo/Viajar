#!/usr/bin/env bash
# Sitios útiles de OpenStreetMap de todo el mundo, en un archivo por país y categoría (tools/sitios.mjs), para que la app
# no dependa de los servidores públicos de Overpass. Necesita osmium-tool, node y python3. Lo corre el workflow «Sitios».
# El planeta (unos 100 GB) no cabe en el disco de GitHub: se lee tres veces de la red y se filtra al vuelo.
# Uso: tools/sitios.sh CARPETA_DE_SALIDA   (con PLANETA=archivo.osm.pbf lee ese archivo en vez del planeta)
set -euo pipefail
out=$1
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
key=${PLANETA:-$(python3 "$here/planeta.py" ultima)}
echo "Copia: $key"
leer() { if [ -n "${PLANETA:-}" ]; then cat "$PLANETA"; else python3 "$here/planeta.py" "$key"; fi; }
# osmium getid termina con 1, sin decir nada, si falta algún objeto (en OpenStreetMap siempre hay alguna referencia rota):
# no es un fallo. Con cualquier mensaje (lectura cortada, disco lleno) o si falla la descarga, sí
sacar() {
  local st
  set +e; leer | osmium getid -F pbf -i "$1" -O -o "$2" - 2> "$tmp/errores"; st=("${PIPESTATUS[@]}"); set -e
  cat "$tmp/errores"
  [ "${st[0]}" -eq 0 ] && [ "${st[1]}" -le 1 ] && [ ! -s "$tmp/errores" ] || { echo "Lectura cortada: ${st[*]}"; exit 1; }
}
paso() { echo "$(date -u +%T) $1"; }

paso '1/3 los sitios'
mapfile -t filtros < <(node "$here/sitios.mjs" filtros)
leer | osmium tags-filter -R -F pbf -O -o "$tmp/sitios.pbf" - "${filtros[@]}"

paso '2/3 las vías y los nodos que forman las relaciones'
osmium cat "$tmp/sitios.pbf" -t relation -f opl | node "$here/sitios.mjs" miembros > "$tmp/miembros.ids"
sacar "$tmp/miembros.ids" "$tmp/miembros.pbf"

paso '3/3 la posición de cada punto de esas vías'
osmium merge "$tmp/sitios.pbf" "$tmp/miembros.pbf" -O -o "$tmp/todo.pbf"
osmium cat "$tmp/todo.pbf" -t way -t relation -f opl | node "$here/sitios.mjs" nodos "$tmp/miembros.ids" | sort -u > "$tmp/nodos.ids"
sacar "$tmp/nodos.ids" "$tmp/nodos.pbf"

paso 'Archivos por país'
curl -sSfL --retry 5 -o "$tmp/paises.geojson" https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_admin_0_countries.geojson
osmium merge "$tmp/todo.pbf" "$tmp/nodos.pbf" -O -o "$tmp/con-nodos.pbf"
fecha=$(sed -E 's/.*planet-([0-9]{2})([0-9]{2})([0-9]{2}).*/20\1-\2-\3/' <<< "$key")
osmium add-locations-to-ways --keep-member-nodes --ignore-missing-nodes "$tmp/con-nodos.pbf" -f opl -o - \
  | node --max-old-space-size=10000 "$here/sitios.mjs" crear "$tmp/paises.geojson" "$out" "$fecha" "$tmp/miembros.ids"
paso 'Hecho'
