# Visor cantonal de Los Ríos: Quevedo y Babahoyo

Mapas de riesgo de dos cantones de Los Ríos, Ecuador, en un solo sitio.

- **Quevedo:** <https://pedrolozano120.github.io/visor-cantonal/>
- **Babahoyo:** <https://pedrolozano120.github.io/visor-cantonal/babahoyo/>

> Producto académico preliminar. **No es un aviso oficial.** En una emergencia llama al 911.

## Qué hay en Babahoyo

- Agua vista por radar en cada pasada del satélite desde enero de 2026, comparada con 2014–2025. **Se actualiza sola** cada vez que hay una imagen nueva ([cómo funciona](automatico/LEEME.md)).
- Pronóstico a 15 días con GEOGLOWS, con mapa de agua muy probable y posible (experimental), y simulador de superficie inundada.
- Tres amenazas: inundación, socavamiento y deslizamiento.
- Censo 2022 por manzana, sector disperso y recinto: 186 polígonos rurales con sus 586 recintos y 16.773 edificaciones.
- 40 reportes de inundación con fecha, fuente y calidad de la ubicación.
- Capas para QGIS y tablas en `babahoyo/descargas/`.

## Cómo está organizado

| Carpeta o archivo | Contenido |
|---|---|
| `index.html`, `data/`, `*.js`, `*.css` | Visor de Quevedo |
| `babahoyo/` | Visor de Babahoyo |
| `babahoyo/datos/`, `babahoyo/capas/` | Datos y mapas que usa el visor |
| `automatico/` y `.github/workflows/` | El programa que agrega imágenes nuevas dos veces al día |

Es un sitio estático: no necesita compilarse. Para verlo en tu computadora, abre una terminal en esta carpeta, ejecuta `python -m http.server` y entra a <http://localhost:8000>.

## Límites que conviene conocer

- El radar casi no ve el agua entre las casas, así que en la ciudad muestra menos de la que hubo.
- Se le escapa cerca de una cuarta parte del agua real y puede marcar como agua los arrozales con riego.
- El simulador y la tendencia salen de observaciones; no son un modelo hidráulico.

El detalle está en la sección «Método» del visor.

## Fuentes

INEC (Censo 2022 y Marco Geoestadístico 2026), CONALI, IGM, Copernicus (Sentinel-1 y GLO-30), JRC Global Surface Water, GEOGLOWS, Secretaría Nacional de Gestión de Riesgos y Prefectura de Los Ríos. Cada capa conserva las condiciones de uso de su fuente.

Universidad Técnica Estatal de Quevedo, Facultad de Ciencias de la Ingeniería, Ingeniería Ambiental.
