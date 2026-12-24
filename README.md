# Reppy

App de calistenia con rol: registras repeticiones, subes de nivel, te equipas y peleas contra jefes con
el resto de la comunidad. Gratis, en el navegador: [reppy.romandev.app](https://reppy.romandev.app)

- Siete atributos que suben según lo que entrenas, con equipo, pociones y habilidades.
- Jefes de la comunidad con vida compartida, y una campaña para jugar a tu ritmo.
- Duelos en directo, retos de 24 horas, ranking y feed.
- Entrenos guiados y rutinas propias. Conexión con Hevy.

## Con qué está hecha

- **`frontend/`**: Vue 3, Vite, vite-ssg, Pinia y Tailwind.
- **`backend/`**: Node 22, Express 5 y PostgreSQL, con SQL sin ORM. Pusher para el directo y Web Push para los avisos.

## Arrancar en local

Hacen falta Node 22 y PostgreSQL.

```bash
npm install
cp backend/.env.example backend/.env              # DATABASE_URL y JWT_SECRET son obligatorias
cp frontend/.env.example frontend/.env.local
npm run seed:dev -w backend                       # personas y datos de ejemplo, solo en una base local
npm run dev -w backend                            # API en el puerto 5001
npm run dev -w frontend                           # web en el 5173
```

El esquema (`backend/schema.sql`) se aplica solo al arrancar. Entra con `demo@reppy.local` / `reppy-demo`.
En Windows, `dev.bat` levanta las dos partes.

## Comprobaciones

```bash
npm test -w backend                               # las de integración necesitan DATABASE_URL a una base de pruebas
npm run check:i18n -w frontend
cd frontend && npx vite-ssg build                 # compila sin tocar nada de fuera
```

`npm run build` es el de producción: además avisa a los buscadores (IndexNow). No lo uses para probar.

## Más

- `CLAUDE.md`: guía del código y convenciones.
- `docs/`: decisiones, auditorías y planes. Métricas en `docs/NORTH_STAR_METRICS.md`.
- Iconos de [game-icons.net](https://game-icons.net), con licencia [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
