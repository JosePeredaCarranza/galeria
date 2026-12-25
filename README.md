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
- `luz/`: luz del edificio ya calculada, una imagen por zona y `luz.bin` para las piezas pequeñas. `luz/m/`: versión para teléfonos.
- `taller/`: herramientas para volver a calcular la luz.
- `fotos/`: imágenes completas. `fotos/m/`: versiones ligeras para teléfonos.

No hay compilación. Para verla en tu computadora, sirve la carpeta (`python3 -m http.server`) y abre `http://localhost:8000`. Abrir `index.html` directamente no funciona, porque el navegador bloquea las imágenes en 3D.

Al cambiar un script o la luz, sube el número `?v=` en `index.html` y en `galeria.js` para que nadie vea una versión guardada.

## Volver a calcular la luz

El sol, las lámparas y sus rebotes se calculan con Blender y se guardan en `luz/`. Hace falta repetirlo si cambias muros, piezas, lámparas, obras o su ubicación; mover solo textos o controles no lo requiere. Si la geometría deja de coincidir, la consola del navegador lo avisa.

1. Sirve la carpeta en el puerto 8123 e instala Playwright para Node, y `bpy`, `opencv-python-headless` y `pillow` para Python.
2. `node taller/exportar.js escena.json`
3. `python taller/hornear.py escena.json calculo 30` (cerca de una hora con cuatro núcleos; con 4 en lugar de 30 sale una prueba en minutos)
4. `python taller/componer.py escena.json calculo luz` (aquí se ajusta el equilibrio entre sol, cielo, lámparas y focos sin repetir el paso 3)

## Despliegue

Cada cambio en `main` se publica en GitHub Pages con `.github/workflows/deploy.yml`.

## Fuentes

- Datos de las obras: fichas de [museoreinasofia.es](https://www.museoreinasofia.es/). Cada obra enlaza a la suya.
- Imágenes: Wikimedia Commons, marcadas allí como de dominio público. Cada obra enlaza a su archivo.
- Pieza para violonchelo: [Radio del Museo Reina Sofía](https://radio.museoreinasofia.es/en/node/1990), CC BY-NC-SA 4.0. Se escucha desde el servidor del museo.
