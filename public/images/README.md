# Local image assets

These images are now wired into the app.

## Experience covers

- `unsa.jpg` → Conoce la UNSA cover on Home and first detail slide
- `conoce-la-unsa.jpg` → second slide in the Conoce la UNSA detail gallery
- `sillar.jpg` → Ruta del Sillar
- `santa catalina.jpg` → Monasterio de Santa Catalina
- `sabores-de-arequipa.webp` → Sabores de Arequipa
- `sabores-route-map.png` → static street-map capture for the Sabores route

Referenced from `src/data/experiences.json`:

```json
"image": "images/experiences/unsa.jpg",
"images": [
  "images/experiences/unsa.jpg",
  "images/experiences/conoce-la-unsa.jpg"
]
```

```json
"image": "images/experiences/sillar.jpg"
"image": "images/experiences/santa%20catalina.jpg"
"image": "images/experiences/sabores-de-arequipa.webp"
```

## Item photos

- `rocoto.jpg` → Rocoto Relleno info sheet

Referenced from `src/data/items.json`:

```json
"image": "images/items/rocoto.jpg"
```

`public/` is served from the site root by Vite and copied into `dist/` during builds.
