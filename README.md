# Obras del Reina Sofía en 3D

Galería virtual en primera persona con 65 obras reales de la colección del Museo Reina Sofía, colgadas a su tamaño verdadero en un claustro con jardín y siete salas.

Dirección: https://galeria.poqata.com

Proyecto independiente, sin relación oficial con el museo. El edificio es una recreación.

## Archivos

- `index.html`: página y estilos.
- `galeria.js`: salas, luz, movimiento y controles (Three.js r160, desde jsDelivr).
- `obras.js`: datos y ubicación de cada obra, y textos de sala.
- `fotos-*.js`: imágenes de cada sala, incluidas en el código.

No hay compilación. Para verla en tu computadora, abre `index.html` con conexión a internet.

## Despliegue

Cada cambio en `main` se publica en GitHub Pages con `.github/workflows/deploy.yml`.

## Fuentes

- Datos de las obras: fichas de [museoreinasofia.es](https://www.museoreinasofia.es/). Cada obra enlaza a la suya.
- Imágenes: Wikimedia Commons, marcadas allí como de dominio público. Cada obra enlaza a su archivo.
