# Capacitaciones docentes CERTUS

Aplicación web para asignar, seguir y certificar las capacitaciones de docentes. Es una versión con Firebase de un proyecto hecho originalmente en PHP y MySQL.

## Funcionalidades

**Docente**
- Ve sus capacitaciones asignadas, su progreso general y las fechas límite.
- Avanza en cada capacitación en etapas de 25 %, con 10 segundos de espera entre avances.
- Recibe avisos de capacitaciones por vencer (7 días o menos) y vencidas.
- Obtiene una constancia con código al llegar al 100 %, que puede imprimir o guardar como PDF.

**Gestor (administrador)**
- Consulta el estado general, las alertas y el seguimiento de cada docente.
- Crea, edita, activa y desactiva capacitaciones.
- Asigna capacitaciones con fecha límite.
- Revisa reportes y los filtra por capacitación.

## Tecnologías

- HTML, CSS y JavaScript (módulos ES), sin framework ni compilación
- Firebase Authentication (correo y contraseña)
- Cloud Firestore
- Firebase Hosting
- Firebase JS SDK 10.14.1, cargado desde la CDN de Google

## Estructura

```
├── public/               # Sitio que se publica
│   ├── index.html        # Inicio de sesión
│   ├── docente.html      # Panel del docente
│   ├── capacitacion.html # Detalle y avance
│   ├── constancia.html   # Constancia imprimible
│   ├── admin.html        # Panel del gestor
│   ├── css/
│   ├── imagenes/
│   └── js/
├── herramientas/
│   └── cargar-datos.html # Carga inicial de datos de ejemplo (no se publica)
├── firestore.rules       # Reglas de seguridad
├── firestore.indexes.json
└── firebase.json
```

## Instalación

### Requisitos
- [Node.js](https://nodejs.org/) y Firebase CLI (`npm install -g firebase-tools`)
- Python 3 (u otro servidor local)
- Una cuenta de Firebase

### Pasos

1. Clona el repositorio y entra a la carpeta.
2. Crea un proyecto en la [consola de Firebase](https://console.firebase.google.com/), registra una app web, crea la base de datos Firestore y activa **Authentication → Correo electrónico/contraseña**.
3. Copia la configuración de tu app en `public/js/firebase-config.js`.
4. Pon el ID de tu proyecto en `.firebaserc`.
5. Publica las reglas:
   ```bash
   firebase login
   firebase deploy --only firestore
   ```
6. En `herramientas/cargar-datos.html`, define la contraseña y las cuentas de ejemplo.
7. Desde la raíz del proyecto, inicia un servidor local:
   ```bash
   python -m http.server 8000
   ```
8. Abre `http://localhost:8000/herramientas/cargar-datos.html` y pulsa **Cargar datos** (una sola vez).
9. Prueba la app en `http://localhost:8000/public/`.

### Despliegue

```bash
firebase deploy
```

## Modelo de datos

| Colección | Contenido |
|---|---|
| `usuarios/{uid}` | Nombres, apellidos, correo y rol |
| `capacitaciones/{id}` | Nombre, descripción, horas y estado |
| `inscripciones/{uid_idCap}` | Avance, fecha de asignación y fecha límite |
| `constancias/{uid_idCap}` | Código y fecha de emisión |
| `config/contador` | Número de la última constancia |

## Seguridad

Las reglas de `firestore.rules` limitan el acceso a correos `@certus.edu.pe` y controlan los permisos según el rol. La cuenta de gestor está definida como `gestor@certus.edu.pe`; si la cambias, actualiza las reglas y `cargar-datos.html`.

El proyecto no verifica que el correo pertenezca a quien se registra. Antes de usarlo con datos reales conviene exigir correo verificado y controlar quién puede crear cuentas.
