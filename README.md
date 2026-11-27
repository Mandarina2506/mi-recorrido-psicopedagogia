# Mi recorrido · Licenciatura en Psicopedagogía

Aplicación web personal para organizar el plan de estudios, seguir el avance de la carrera y reunir materiales de cada materia.

## Funciones de esta versión

- Crear los años o ciclos de la carrera y agregar, editar o eliminar materias.
- Marcar cada materia como **Pendiente**, **En curso** o **Aprobada**.
- Ver el porcentaje de avance general y el progreso por año. El porcentaje se calcula sobre las materias marcadas como aprobadas.
- Guardar documentos de estudio (PDF, Word, PowerPoint, Excel y texto).
- Escribir resúmenes dentro de cada materia o adjuntar resúmenes que ya tengas.
- Subir imágenes, fotografías de apuntes, esquemas y gráficos.
- Guardar notas personales por materia.
- Buscar materias por nombre o código.
- Exportar e importar una copia de seguridad con materias y archivos adjuntos.
- Diseño adaptable a computadoras y celulares.

## Cómo probarla en tu computadora

1. Descargá y descomprimí el ZIP del proyecto.
2. Abrí la carpeta `psicopedagogia-app`.
3. En Windows, hacé doble clic en `INICIAR.bat`. Se abrirá el navegador en `http://localhost:8000`.
4. Creá los años de la carrera y agregá las materias correspondientes.

No necesita `npm install` ni una base de datos externa. El archivo `INICIAR.bat` utiliza el servidor simple incluido en Python para probar la aplicación localmente. Los datos y archivos se guardan en el almacenamiento local del navegador mediante IndexedDB. También podés abrir `index.html` directamente, aunque usar el servidor local evita restricciones de algunos navegadores con archivos locales.

## Publicarla en GitHub Pages

1. Entrá a GitHub y creá un repositorio nuevo, por ejemplo `mi-recorrido-psicopedagogia`.
2. Descomprimí el ZIP y subí **el contenido** de la carpeta del proyecto al repositorio. `index.html` debe quedar en la raíz del repositorio, no dentro de otra carpeta.
3. En el repositorio, abrí **Settings → Pages**.
4. En **Build and deployment**, elegí **Deploy from a branch**.
5. Seleccioná la rama `main` y la carpeta `/ (root)`. Guardá los cambios.
6. Esperá a que GitHub Pages publique el sitio. La dirección aparecerá en la misma sección de Pages.

Cada vez que hagas cambios, subí los archivos actualizados al repositorio y GitHub Pages volverá a publicar la aplicación.

## Importante: dónde se guardan tus datos

GitHub Pages publica la aplicación, pero **no sincroniza los datos**. Las materias, los resúmenes, las notas y los archivos se guardan en el navegador y dispositivo donde los cargaste. Para pasar tus datos a otro dispositivo:

1. Abrí la aplicación en el dispositivo original.
2. Elegí **Exportar copia** y guardá el archivo JSON.
3. Abrí la aplicación en el otro dispositivo y elegí **Importar copia**.

La importación reemplaza los datos que ya existan en ese navegador. Conservá más de una copia de seguridad cuando actualices tu plan.

Los archivos individuales tienen un límite de 50 MB. El espacio total disponible depende del navegador y del dispositivo. No borres los datos del sitio desde la configuración del navegador sin antes exportar una copia.

## Plan de estudios

La aplicación comienza sin materias precargadas porque el plan oficial cambia según la universidad y la resolución curricular. Cargá el nombre de cada año y sus asignaturas tal como aparecen en tu facultad. En una próxima versión se puede incorporar el plan oficial completo cuando se conozca la institución y el plan vigente.

## Estructura del proyecto

```text
psicopedagogia-app/
├── index.html
├── styles.css
├── fairycore.css
├── app.js
├── fairy-effects.js
├── README.md
├── INICIAR.bat
├── .nojekyll
└── assets/
    ├── portada.jpg
    ├── arbol-art-nouveau.jpg
    ├── rosas-borgona.jpg
    ├── enredadera-art-nouveau.jpg
    └── hada.webp
```

## Identidad visual Fairycore + Cottagecore + Kawaii (actualización 1.2)

La interfaz combina el marco botánico Art Nouveau de la versión anterior con una estética de diario scrapbook: fondo verde pasto suave, motivos repetidos de flores, remolinos, frutillas y estrellas; tarjetas claras con borde rosa y costura punteada; botones redondeados; y detalles en rosa, menta y celeste pastel.

Las tipografías son Dancing Script para títulos, Fredoka para subtítulos y Nunito para el texto de lectura. Se agregaron pétalos que caen, destellos animados y una hadita interactiva que aparece en una posición distinta al cargar la página. Las animaciones se desactivan cuando el dispositivo tiene activada la preferencia de movimiento reducido.

Los recursos gráficos están en `assets/`: árbol, rosas, enredadera y la ilustración tipo sticker utilizada en la portada. El diseño nuevo está en `fairycore.css` y los efectos decorativos en `fairy-effects.js`; se pueden modificar sin tocar la lógica principal de `app.js`.
