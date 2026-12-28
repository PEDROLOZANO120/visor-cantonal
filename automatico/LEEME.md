# Cómo se actualiza solo el visor de Babahoyo

GitHub ejecuta [`actualiza.py`](actualiza.py) dos veces al día (06:20 y 16:40, hora de Ecuador). Nadie tiene que hacer nada.

1. **Busca** pasadas nuevas del radar Sentinel-1 en Microsoft Planetary Computer. El satélite pasa sobre el cantón cada 2 a 4 días.
2. **Descarga** solo el recorte de Babahoyo.
3. **Marca el agua:** puntos de 31 m con señal menor a −12,5 dB que cayó al menos 3 dB frente a la época seca, sin contar los ríos permanentes.
4. **Revisa** que la imagen cubra el cantón, que no venga corrida y que no marque agua en la ciudad sin motivo. Si no pasa, no la publica y anota el motivo en `babahoyo/datos/estado.json`.
5. **Calcula** la superficie por parroquia y las personas, edificaciones, escuelas y centros de salud a menos de 60 m.
6. **Guarda** la copia del día del pronóstico de GEOGLOWS y publica la página.

## Lo que puedes hacer tú

- **Correrlo ahora:** pestaña **Actions** › **Radar de Babahoyo** › **Run workflow**.
- **Pausarlo:** en esa misma página, menú **⋯** › **Disable workflow**.
- **Ver qué hizo:** cada imagen nueva deja un cambio en la pestaña **Code** › **Commits**, por ejemplo «Radar: 2026-12-29: 198,4 km2».

Si pasan 12 días sin imágenes o 3 días con errores, el programa abre un aviso en la pestaña **Issues** y lo cierra solo cuando se recupera.

## Cuánto se parece a lo publicado antes

Se probó con 12 fechas de 2026 que ya estaban en el visor. La superficie salió igual, con diferencias de hasta 0,2 km², y los mapas coincidieron entre 97,8 y 99,7 %. También descartó por sí solo la imagen del 31 de mayo de 2026, que venía corrida 1,2 km.

## Archivos

| Archivo | Qué es |
|---|---|
| `actualiza.py` | El programa |
| `base/epoca_seca.npz` | Señal normal del suelo seco: mediana de 15 imágenes de agosto a octubre de 2024 y 2025. Se rehace con `python automatico/actualiza.py --referencia` |
| `base/malla.npz` | Límite del cantón, ríos permanentes, parroquias y ciudad |
| `base/edificios.npz` | Edificaciones del marco censal y personas por edificación, en promedio de su manzana o recinto |
| `requisitos.txt` | Bibliotecas de Python |
