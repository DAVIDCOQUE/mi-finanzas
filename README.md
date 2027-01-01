# Mi Finanzas

PWA personal para controlar ingresos, gastos, cuentas, tarjetas, presupuestos y metas.
Funciona sin conexión y guarda todos los datos en el dispositivo (IndexedDB).

## Requisitos

Node 24.15 o superior.

## Comandos

| Comando | Uso |
|---|---|
| `npm install` | Instala las dependencias |
| `npm start` | Desarrollo en `http://localhost:4200` (sin service worker) |
| `npm test -- --watch=false` | Pruebas unitarias |
| `npm run build` | Producción en `dist/mi-finanzas/browser` |

## Arquitectura

`Página → Servicio (reglas) → Repositorio → Dexie`

- `core/models`: entidades y tipos.
- `core/database`: esquema, datos iniciales y repositorios.
- `core/utils`: funciones puras de dinero, fechas, saldos y validación.
- `core/services/ledger.service.ts`: vista reactiva de cuentas, movimientos y saldos derivados.
- `core/services`: arranque, ajustes, avisos y actualizaciones.
- `core/errors`: errores previstos (`AppError`) y manejador global.
- `features`: una carpeta por pantalla, con carga diferida.
- `shared`: componentes reutilizables.

Angular 22 usa OnPush por defecto; el estado de las vistas debe ser un signal.
Las reglas de cálculo están en [docs/reglas-contables.md](docs/reglas-contables.md).

## Despliegue

Cada cambio en `main` se prueba y se publica en <https://davidcoque.github.io/mi-finanzas/>
(`.github/workflows/deploy.yml`).

Para otro servidor, publicar el contenido de `dist/mi-finanzas/browser` como sitio estático:

- **HTTPS obligatorio.** Sin él no hay instalación ni modo sin conexión.
- **En la raíz de un dominio o subdominio.** Para una subcarpeta, compilar con `--base-href /carpeta/`.
- **Rutas desconocidas** (sin archivo) deben responder `index.html`.
- **Sin caché** para `index.html`, `ngsw.json` y `ngsw-worker.js`.

IndexedDB depende del dominio: cambiarlo equivale a empezar con una base vacía.

## Probar en el teléfono por Wi-Fi

`npm start -- --host 0.0.0.0` y abrir `http://IP-DEL-PC:4200` en el teléfono, en la misma red.
Sirve para revisar pantallas y rapidez. Sin HTTPS no se instala ni funciona sin conexión, y esos
datos no pasan solos a la versión publicada: hay que llevarlos con un respaldo JSON.

## Agregar con IA

La pantalla «Agregar con IA» copia unas instrucciones para pegarlas en ChatGPT, Claude u otro asistente.
Este responde con un bloque JSON que se pega en la app, se revisa y se confirma. La app no se conecta con
ninguna IA: el intercambio es siempre copiar y pegar.

- `core/utils/ai-prompt.ts`: instrucciones y estado actual. Solo lleva importes si el usuario lo marca.
- `core/utils/ai-import.ts`: valida el bloque y calcula los cambios. Si hay un problema no se guarda nada.

## Respaldos

En Ajustes → Respaldo y datos:

- **JSON:** copia completa, la única que sirve para restaurar. Se valida entera antes de escribir y
  reemplaza todos los datos en una sola transacción. **No está cifrado.**
- **CSV:** solo movimientos, para Excel en español (`;` y coma decimal). No se puede importar.
- **Empezar de cero:** exige escribir `CERO`, descarga un respaldo, borra los movimientos y deja las cuentas
  en cero. Conserva cuentas, gastos fijos, presupuestos, categorías y metas.
- **Eliminar todo:** exige escribir `BORRAR` y restablece categorías y metas iniciales.

El formato lleva un número de versión (`core/utils/backup.ts`). Al cambiar el modelo de datos hay que
aumentarlo y convertir los respaldos anteriores.

## Fases

- [x] 1. Proyecto, navegación, tema, base de datos, modelos y PWA
- [x] 2. Cuentas, movimientos y saldos
- [x] 3. Tarjetas, categorías y presupuestos
- [x] 4. Inicio, historial y estadísticas
- [x] 5. Metas y respaldos
- [ ] 6. Pruebas en dispositivo y optimización

Aplazado: APK/AAB con Capacitor, bloqueo con huella y sincronización con un servidor propio.
