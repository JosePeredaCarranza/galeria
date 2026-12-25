# Obras del Reina Sofía en 3D

Galería virtual en primera persona con 65 obras reales de la colección del Museo Reina Sofía, colgadas a su tamaño verdadero en un claustro con jardín y siete salas.

Dirección: https://galeria.poqata.com

Proyecto independiente, sin relación oficial con el museo. El edificio es una recreación.

## Archivos

- `index.html`: página, estilos y créditos.
- `galeria.js`: salas, luz, movimiento, recorrido y controles (Three.js r160, desde jsDelivr).
- `sonido.js`: ambiente sonoro generado con Web Audio, sin grabaciones.
- `obras.js`: datos y ubicación de cada obra, y textos de sala.
- `fotos.js`: archivo de origen, medidas y color medio de cada imagen.
- `fotos/`: imágenes completas. `fotos/m/`: versiones ligeras para teléfonos.

No hay compilación. Para verla en tu computadora, sirve la carpeta (`python3 -m http.server`) y abre `http://localhost:8000`. Abrir `index.html` directamente no funciona, porque el navegador bloquea las imágenes en 3D.

Al cambiar un script, sube el número `?v=` en `index.html` para que nadie vea una versión guardada.

## Despliegue

Cada cambio en `main` se publica en GitHub Pages con `.github/workflows/deploy.yml`.

## Fuentes

- Datos de las obras: fichas de [museoreinasofia.es](https://www.museoreinasofia.es/). Cada obra enlaza a la suya.
- Imágenes: Wikimedia Commons, marcadas allí como de dominio público. Cada obra enlaza a su archivo.
- Pieza para violonchelo: [Radio del Museo Reina Sofía](https://radio.museoreinasofia.es/en/node/1990), CC BY-NC-SA 4.0. Se escucha desde el servidor del museo.
