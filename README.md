# UchiMATT&CK

Plataforma de reporting para ejercicios **Purple Team** basada en la matriz [MITRE ATT&CK](https://attack.mitre.org/). Documenta los procedimientos del Red Team y las detecciones del Blue Team en un único lugar, genera informes DOCX profesionales y permite seguir la evolución entre retests.

```
 ┌──────────────────────────────────────────────────────────┐
 │                     UchiMATT&CK                         │
 │                                                          │
 │   Red Team ──► Findings ◄── Blue Team                   │
 │       │            │             │                       │
 │   Procedimientos   │      Detecciones                   │
 │   Comandos         │      Gaps                          │
 │   Herramientas     │      Tiempos de respuesta          │
 │                    ▼                                     │
 │          Informe DOCX generado                          │
 └──────────────────────────────────────────────────────────┘
```

## Características principales

- **Gestión de engagements**: Crea ejercicios Purple Team con cliente, alcance, equipo y fechas
- **Findings mapeados a ATT&CK**: Cada hallazgo se vincula a una táctica y técnica MITRE ATT&CK
- **Perspectiva dual**: Campos separados para Red Team (procedimiento, comandos, herramientas) y Blue Team (detección, gaps, tiempos de respuesta)
- **Editor enriquecido**: Editor TipTap con soporte para texto formateado, código, tablas e imágenes embebidas
- **Sesiones y retests**: Ejecuta múltiples rondas (Initial, Retest 1, Retest 2...) y sigue la evolución de cada finding
- **Carry-over de findings**: Los findings no bloqueados se arrastran automáticamente a la siguiente sesión
- **Generación de informes DOCX**: Plantillas personalizables con texto enriquecido e imágenes
- **Importación/exportación CSV**: Importa findings en bulk o exporta para análisis
- **Tipos de engagement personalizables**: Define campos custom por tipo de ejercicio
- **Matriz ATT&CK visual**: Visualización interactiva de las técnicas del ejercicio
- **RBAC**: 4 roles (admin, lead, red, blue) con permisos granulares por campo
- **2FA con TOTP**: Segundo factor de autenticación opcional
- **Audit log**: Registro de todas las acciones sobre los datos
- **Sincronización MITRE ATT&CK**: Descarga y actualiza tácticas/técnicas desde STIX 2.1
- **Multiidioma**: Interfaz en español e inglés

---

## Arquitectura

```
                  ┌──────────────┐
  :8080 ────────► │   frontend   │ nginx (SPA + proxy)
                  │  (nginx:80)  │
                  └──────┬───────┘
                         │ /api/*
                         ▼
                  ┌──────────────┐
                  │   backend    │ Node.js / Express
                  │  (:4000)     │
                  └──────┬───────┘
                         │
                         ▼
                  ┌──────────────┐
                  │    mongo     │ MongoDB 7
                  │  (:27017)    │
                  └──────────────┘
```

| Servicio   | Imagen base      | Puerto expuesto | Notas                                |
|------------|------------------|-----------------|--------------------------------------|
| `frontend` | `nginx:alpine`   | `8080 → 80`    | Sirve SPA, proxy `/api` al backend   |
| `backend`  | `node:22-alpine` | interno `4000`  | No expuesto fuera de Docker          |
| `mongo`    | `mongo:7`        | interno `27017` | Volumen persistente `mongo-data`     |

**Stack técnico:**
- **Backend**: Node.js, Express 5, Mongoose 9, JWT (access + refresh), Argon2id, Zod, DOMPurify
- **Frontend**: Vue 3, Quasar Framework, Pinia, Vite, TipTap, vue-i18n
- **Informes**: docxtemplater + ImageModule → DOCX con OOXML para texto rico e imágenes

---

## Despliegue con Docker (recomendado)

### Requisitos previos

- **Docker** >= 24.0
- **Docker Compose** v2 (incluido en Docker Desktop)

### Paso 1 — Configurar secretos

Copia y edita el archivo de entorno del backend:

```bash
cp backend/.env.example backend/.env
```

Genera los secretos y pégalos en `.env`:

```bash
# JWT_SECRET (64 bytes)
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# ENCRYPTION_MASTER_KEY (32 bytes)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **Nunca subas tu `.env` al repositorio.** El archivo `.env.example` incluido es una plantilla con valores placeholder.

### Paso 2 — Construir y arrancar

```bash
docker compose build
```

```bash
docker compose up -d
```

La primera vez tarda ~2 minutos (npm install + quasar build). Después es instantáneo gracias al cache de capas.

### Paso 3 — Verificar

```bash
docker compose ps
```

Los tres contenedores deben estar `running (healthy)` para mongo y `running` para backend/frontend.

Abre el navegador en **http://localhost:8080**

Comprueba el health check del backend:

```bash
curl http://localhost:8080/api/health
```

### Paso 4 — Crear usuario admin inicial

La primera vez no hay usuarios. Conéctate al contenedor del backend:

```bash
docker compose exec backend node -e "
const mongoose = require('mongoose');
const { User } = require('./src/models');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const exists = await User.findOne({ username: 'admin' });
  if (exists) { console.log('Admin ya existe'); }
  else {
    await User.create({ username: 'admin', email: 'admin@local', password: 'Cambiame123!', role: 'admin' });
    console.log('Usuario admin creado');
  }
  await mongoose.disconnect();
})()"
```

> **Cambia la contraseña desde el perfil tras el primer login.**

### Comandos útiles

| Acción                         | Comando                             |
|--------------------------------|-------------------------------------|
| Ver logs en tiempo real        | `docker compose logs -f`            |
| Logs solo del backend          | `docker compose logs -f backend`    |
| Reiniciar un servicio          | `docker compose restart backend`    |
| Parar todo                     | `docker compose down`               |
| Parar y borrar datos           | `docker compose down -v`            |
| Rebuild tras cambios de código | `docker compose build --no-cache`   |
| Shell en el backend            | `docker compose exec backend sh`    |
| Shell en MongoDB               | `docker compose exec mongo mongosh` |

---

## Desarrollo local (sin Docker)

### Requisitos

- **Node.js** >= 20
- **MongoDB** >= 7 (o ejecutado con Docker: `docker compose up mongo -d`)

### Instalación

```bash
# Backend
cd backend
cp .env.example .env
# Edita .env con tus secretos (ver Paso 1 de Docker)
npm install

# Frontend
cd ../frontend
npm install
```

### Arrancar

```bash
# Terminal 1: MongoDB con Docker
docker compose up mongo -d

# Terminal 2: Backend con nodemon
cd backend && npm run dev

# Terminal 3: Frontend con Quasar dev server
cd frontend && npx quasar dev
```

El frontend en desarrollo usa `VITE_API_URL=http://localhost:4000/api` (definido en `frontend/.env.development`).

### Tests

```bash
cd backend && npm test
```

Los tests usan `mongodb-memory-server` (no necesitan MongoDB real).

---

## Producción / VPS

1. Clona el repo y configura los secretos (ver Paso 1)
2. Cambia el puerto en `docker-compose.yml` si `8080` está ocupado
3. Para HTTPS, pon un reverse proxy (Caddy, Traefik o nginx externo) delante del puerto 8080
4. Configura `CORS_ORIGIN` en el backend con tu dominio:
   ```
   CORS_ORIGIN=https://mi-dominio.com
   ```

---

## Uso de la herramienta

### Flujo de trabajo típico

1. **Crear un engagement** (Engagements → Nuevo): Define nombre, cliente, alcance, fechas y equipo
2. **Sincronizar ATT&CK** (se hace automáticamente en el primer arranque o desde Matriz ATT&CK)
3. **Crear findings**: Desde el engagement, añade findings vinculados a tácticas/técnicas ATT&CK
4. **Documentar Red Team**: Procedimiento (texto rico), comandos ejecutados, herramientas usadas, resultado
5. **Documentar Blue Team**: Estado de detección, método, gaps, tiempos de respuesta
6. **Ejecutar retests**: Crea nuevas sesiones, arrastra findings no bloqueados y documenta la evolución
7. **Generar informe**: Selecciona una plantilla DOCX y genera el informe con un clic

### Roles y permisos

| Rol     | Puede hacer                                                                      |
|---------|----------------------------------------------------------------------------------|
| `admin` | Todo: gestión de usuarios, audit logs, eliminar engagements, gestión de plantillas |
| `lead`  | Crear/editar engagements, gestionar findings, generar informes                    |
| `red`   | Editar campos de Red Team en findings de sus engagements                          |
| `blue`  | Editar campos de Blue Team en findings de sus engagements                         |

### Secciones de un finding

Cada finding tiene dos perspectivas:

**Red Team:**
- **Título**: Nombre descriptivo del hallazgo
- **Táctica y técnica ATT&CK**: Vinculación con la matriz
- **Severidad**: critical / high / medium / low / info
- **Procedimiento**: Descripción detallada del ataque (editor rico con imágenes)
- **Comandos**: Comandos ejecutados (editor rico)
- **Herramientas**: Lista de herramientas utilizadas
- **Resultado**: blocked / degraded / achieved / not_tested

**Blue Team:**
- **Estado de detección**: detected / blocked / partial / none
- **Método de detección**: Cómo se detectó (editor rico)
- **Gaps de detección**: Qué falló o qué se puede mejorar (editor rico)
- **Tiempos**: Tiempo hasta detección y tiempo hasta respuesta
- **Logs recolectados**: Si se recopilaron logs para el análisis

**Recomendaciones**: Campo compartido con recomendaciones de mejora (editor rico)

### Sesiones y retests

Los engagements soportan múltiples sesiones de ejecución:

1. **Initial Execution**: Primera ejecución del ejercicio
2. **Retest 1, 2, ...**: Ejecuciones posteriores para verificar mejoras

Al crear una nueva sesión, los findings que no fueron bloqueados se arrastran automáticamente (**carry-over**), permitiendo documentar si las mejoras implementadas fueron efectivas.

### Importación de findings por CSV

Puedes importar findings en bulk mediante CSV. Formato:

```csv
title,technique,tactic,severity,detected,detectionMethod,tools,procedure
"Escaneo de puertos con Nmap",T1595,TA0043,medium,true,"Alerta IDS","Nmap; Masscan","Escaneo SYN de la DMZ"
```

Columnas soportadas: `title`, `technique`, `tactic`, `severity`, `detected`, `detectionMethod`, `tools` (separadas por `;`), `procedure`.

Hay CSVs de ejemplo en la carpeta `Templates/`.

### Datos de demostración

Para poblar la herramienta con datos de ejemplo:

```bash
# Backend en ejecución + usuario admin creado
node backend/seed-demo.js
node backend/scripts/seed-engagements.js
```

---

## Plantillas de informe DOCX

UchiMATT&CK genera informes DOCX usando [docxtemplater](https://docxtemplater.com/). Las plantillas son archivos `.docx` normales con **tags** que se reemplazan por los datos del engagement.

### Gestión de plantillas

1. Ve a **Plantillas** en el menú lateral
2. Sube un archivo `.docx` con los tags deseados
3. Marca una plantilla como **por defecto** si quieres que se use automáticamente
4. Para generar un informe: desde un engagement, haz clic en **Generar Informe** y selecciona la plantilla

### Sintaxis de tags

Los tags siguen la sintaxis de docxtemplater:

| Sintaxis | Descripción |
|----------|-------------|
| `{variable}` | Inserta texto plano |
| `{@variable_xml}` | Inserta OOXML (texto enriquecido con formato) |
| `{#array}...{/array}` | Bucle sobre un array |
| `{#condition}...{/condition}` | Condicional (si el valor es truthy) |
| `{%image}` | Inserta una imagen |

### Variables disponibles

#### Nivel de engagement (datos globales)

| Tag | Descripción | Ejemplo |
|-----|-------------|---------|
| `{name}` | Nombre del engagement | PT-2026-042 — Simulación Ransomware |
| `{date}` | Fecha de generación del informe | 23/12/2026 |
| `{date_start}` | Fecha de inicio | 01/12/2026 |
| `{date_end}` | Fecha de fin | 20/12/2026 |
| `{company.name}` | Nombre del cliente | Acme Corp |
| `{client.email}` | Email del contacto | ciso@acme.com |
| `{client.firstname}` | Nombre del contacto | Carlos Mendoza |
| `{scope}` | Alcance del ejercicio | Active Directory + DMZ |
| `{creator.username}` | Usuario que creó el engagement | admin |

#### Estadísticas

| Tag | Descripción |
|-----|-------------|
| `{total_findings}` | Número total de findings |
| `{total_detected}` | Findings detectados o bloqueados |
| `{total_blocked}` | Findings bloqueados |
| `{detection_rate}` | Tasa de detección (%) |
| `{severity_critical}` | Conteo de findings críticos |
| `{severity_high}` | Conteo de findings altos |
| `{severity_medium}` | Conteo de findings medios |
| `{severity_low}` | Conteo de findings bajos |
| `{severity_info}` | Conteo de findings informativos |

#### Bucle de findings (plano)

```
{#findings}
  {identifier}        → IDX-001, IDX-002, ...
  {title}             → Título del finding
  {severity}          → critical / high / medium / low / info
  {technique_id}      → T1595
  {technique_name}    → Active Scanning
  {tactic_id}         → TA0043
  {tactic_name}       → Reconnaissance

  Texto plano:
  {description}       → Procedimiento Red Team (texto plano)
  {poc}               → Comandos ejecutados (texto plano)
  {observation}       → Método de detección Blue Team (texto plano)
  {blue_gaps}         → Gaps de detección (texto plano)
  {remediation}       → Recomendaciones (texto plano)

  OOXML (texto enriquecido con formato e imágenes):
  {@red_procedure_xml}      → Procedimiento con formato
  {@red_commands_xml}       → Comandos con formato
  {@blue_detection_method_xml} → Detección con formato
  {@blue_gaps_xml}          → Gaps con formato
  {@recommendations_xml}    → Recomendaciones con formato

  Otros campos Red Team:
  {red_tools}         → Nmap, Masscan, ...
  {red_outcome}       → blocked / achieved / degraded

  Otros campos Blue Team:
  {blue_detected}           → Sí / No
  {blue_detection_status}   → detected / blocked / partial / none
  {blue_time_to_detect}     → Tiempo hasta detección
  {blue_time_to_respond}    → Tiempo hasta respuesta

  Imágenes por campo (dentro del loop de findings):
  {#description_images}{%image}{caption}{/description_images}
  {#poc_images}{%image}{caption}{/poc_images}
  {#observation_images}{%image}{caption}{/observation_images}
  {#remediation_images}{%image}{caption}{/remediation_images}
{/findings}
```

#### Bucle agrupado por táctica

```
{#tactics}
  {tactic_id}       → TA0043
  {tactic_name}     → Reconnaissance
  {#findings}
    ... (mismos tags que el bucle plano)
  {/findings}
{/tactics}
```

#### Bucle agrupado por sesión

```
{#sessions}
  {session_key}     → initial / retest_1 / ...
  {session_label}   → Initial Execution / Retest 1 / ...
  {total_findings}  → Número de findings en esta sesión
  {#findings}
    ... (mismos tags que el bucle plano)
  {/findings}
{/sessions}
```

#### Retests dentro de un finding

```
{#findings}
  {title}
  {#has_retests}
    Número de retests: {retest_count}
    {#retests}
      Retest #{retest_number}:
      {severity} — {blue_detection_status}
      {description}
    {/retests}
  {/has_retests}
{/findings}
```

#### Equipo

```
{#collaborators}
  {username} — {role} — {email}
{/collaborators}
```

### Crear una plantilla personalizada paso a paso

1. **Abre Word** (o LibreOffice Writer) y crea un documento `.docx` nuevo
2. **Diseña tu informe** con el estilo que quieras: portada, encabezados, tablas, formato...
3. **Inserta los tags** donde quieras que aparezcan los datos. Ejemplo mínimo:

```
                    INFORME PURPLE TEAM
                    {name}

Cliente: {company.name}
Fecha: {date_start} — {date_end}
Alcance: {scope}

RESUMEN EJECUTIVO
Total findings: {total_findings}
Detectados: {total_detected} ({detection_rate}%)
Críticos: {severity_critical} | Altos: {severity_high} | Medios: {severity_medium}

HALLAZGOS POR TÁCTICA

{#tactics}
══════════════════════════════════
{tactic_name} ({tactic_id})
══════════════════════════════════

{#findings}
┌─ {identifier} — {title}
│  Técnica: {technique_name} ({technique_id})
│  Severidad: {severity}
│  Herramientas: {red_tools}
│  Resultado: {red_outcome}
│  Detección: {blue_detection_status}
│
│  PROCEDIMIENTO:
{@red_procedure_xml}
│
│  COMANDOS:
{@red_commands_xml}
│
│  DETECCIÓN:
{@blue_detection_method_xml}
│
│  RECOMENDACIONES:
{@recommendations_xml}
└─────────────────────────────────
{/findings}
{/tactics}
```

4. **Guarda como `.docx`**
5. **Sube a UchiMATT&CK** en Plantillas → Subir plantilla

### Consejos para plantillas

- Usa los tags `{@..._xml}` (con `@`) para campos de texto enriquecido; los tags sin `@` insertan texto plano
- El tag `{@..._xml}` **reemplaza todo el párrafo** donde se encuentra, así que ponlo solo en su propio párrafo
- Para imágenes, usa `{%image}` dentro del bucle `{#description_images}...{/description_images}`
- Los **campos custom** definidos en un Engagement Type están disponibles con el `templateTag` configurado
- Puedes combinar bucles: `{#tactics}` para agrupar por táctica, `{#sessions}` para agrupar por sesión
- La plantilla incluida (`Templates/UchiMattack_Template_v2.docx`) es un buen punto de partida
- Si una variable no existe, se reemplaza por cadena vacía (no produce error)

---

## Variables de entorno

| Variable | Descripción | Valor por defecto |
|----------|-------------|-------------------|
| `NODE_ENV` | Entorno | `development` |
| `PORT` | Puerto del backend | `7000` |
| `MONGO_URI` | URI de conexión a MongoDB | `mongodb://localhost:27017/uchimattack` |
| `JWT_SECRET` | Secreto para firmar tokens JWT | **(requerido)** |
| `JWT_ACCESS_EXPIRY` | Expiración del access token | `15m` |
| `JWT_REFRESH_EXPIRY` | Expiración del refresh token | `7d` |
| `ENCRYPTION_MASTER_KEY` | Clave de cifrado (32 bytes hex) | **(requerido)** |
| `GOOGLE_CLIENT_ID` | OAuth de Google (opcional) | — |
| `GOOGLE_CLIENT_SECRET` | OAuth de Google (opcional) | — |
| `GOOGLE_REDIRECT_URI` | Callback de OAuth | `http://localhost:7000/api/auth/google/callback` |
| `LOGIN_RATE_LIMIT_WINDOW_MS` | Ventana de rate limit para login | `900000` (15 min) |
| `LOGIN_RATE_LIMIT_MAX` | Intentos de login por ventana | `5` |
| `API_RATE_LIMIT_MAX` | Peticiones API por minuto | `100` |
| `CORS_ORIGIN` | Orígenes CORS permitidos (producción) | — |

---

## Estructura del proyecto

```
UchiMattack/
├── backend/
│   ├── src/
│   │   ├── app.js                 # Configuración Express + middlewares
│   │   ├── server.js              # Punto de entrada
│   │   ├── config/                # DB, logger, config
│   │   ├── controllers/           # Lógica de negocio por recurso
│   │   ├── middleware/            # Auth, RBAC, sanitización, rate limit
│   │   ├── models/                # Esquemas Mongoose
│   │   ├── routes/                # Definición de rutas
│   │   ├── services/              # reportGenerator, attackSync
│   │   ├── validators/            # Esquemas Zod
│   │   └── lib/                   # html2ooxml, imageModule
│   ├── tests/                     # Vitest + mongodb-memory-server
│   ├── scripts/                   # Scripts de seeding
│   ├── seed-demo.js               # Engagement de ejemplo con 20 findings
│   ├── Dockerfile
│   └── .env.example               # Plantilla de variables de entorno
├── frontend/
│   ├── src/
│   │   ├── boot/                  # axios, i18n
│   │   ├── components/            # Componentes Vue reutilizables
│   │   ├── composables/           # Lógica compartida (useHtmlEditor, etc.)
│   │   ├── layouts/               # MainLayout (header + sidebar)
│   │   ├── pages/                 # Vistas por ruta
│   │   ├── router/                # Definición de rutas
│   │   ├── stores/                # Stores Pinia (auth, engagements, findings...)
│   │   └── i18n/                  # Traducciones (es.js, en.js)
│   ├── Dockerfile
│   └── nginx.conf                 # SPA + reverse proxy
├── Templates/                     # CSVs de ejemplo y plantilla DOCX
├── certs/                         # Generador de certs para dev
├── docker-compose.yml
├── LICENSE                        # GPLv3
└── README.md
```

---

## API REST

Todas las rutas requieren autenticación JWT (header `Authorization: Bearer <token>`).

### Autenticación

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | `/api/auth/login` | Login (devuelve access + refresh token) |
| POST | `/api/auth/register` | Registro de usuario |
| POST | `/api/auth/refresh` | Renovar access token |
| POST | `/api/auth/logout` | Cerrar sesión (invalidar refresh token) |
| POST | `/api/auth/totp/setup` | Configurar 2FA |
| POST | `/api/auth/totp/verify` | Verificar código TOTP |

### Engagements

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `/api/engagements` | Listar engagements del usuario | todos |
| GET | `/api/engagements/:id` | Detalle de un engagement | miembro |
| POST | `/api/engagements` | Crear engagement | lead, admin |
| PATCH | `/api/engagements/:id` | Actualizar engagement | miembro |
| DELETE | `/api/engagements/:id` | Eliminar engagement | admin |

### Findings

Base: `/api/engagements/:engagementId/findings`

| Método | Ruta | Descripción | Roles |
|--------|------|-------------|-------|
| GET | `/` | Listar findings del engagement | miembro |
| GET | `/:id` | Detalle de un finding | miembro |
| POST | `/` | Crear finding | miembro |
| PATCH | `/:id` | Actualizar finding (RBAC por campo) | miembro |
| DELETE | `/:id` | Eliminar finding | lead, admin |
| POST | `/import` | Importar findings CSV en bulk | miembro |
| GET | `/export` | Exportar findings a CSV | miembro |

### Otros recursos

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/attack/tactics` | Listar tácticas ATT&CK |
| GET | `/api/attack/techniques` | Listar técnicas ATT&CK |
| POST | `/api/attack/sync` | Sincronizar desde STIX 2.1 |
| GET/POST | `/api/templates` | Gestión de plantillas DOCX |
| POST | `/api/reports/generate` | Generar informe DOCX |
| GET | `/api/images/:id` | Obtener imagen almacenada |
| GET | `/api/users` | Gestión de usuarios (admin) |
| GET | `/api/audit-logs` | Logs de auditoría (admin) |

---

## Licencia

[GNU General Public License v3.0](LICENSE)
