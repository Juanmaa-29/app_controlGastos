# Gasto Fácil

Aplicación móvil y web para registrar, consultar y visualizar gastos. Está desarrollada con Ionic, Angular, Capacitor y Supabase.

## Tecnologías principales

- Ionic 8
- Angular 20
- Capacitor 8 para Android
- Supabase Auth y base de datos
- Supabase Edge Functions
- Groq para el análisis de tickets con IA

## Seguridad de la integración con IA

La clave privada de Groq ya no está dentro del frontend. El escáner llama a la función:

```text
supabase/functions/analyze-ticket/index.ts
```

La función obtiene la clave desde el secreto remoto `GROQ_API_KEY` y realiza la petición a Groq desde el servidor.

La URL y la clave publicable de Supabase permanecen en `src/environments/` porque son datos cliente necesarios para que la aplicación se conecte. La seguridad de las tablas debe estar respaldada por políticas RLS correctamente configuradas.

## Estado actual

El proyecto ya puede subirse a GitHub. Todas las pantallas y funciones que no dependen del análisis de tickets conservan su lógica.

El análisis con IA quedará pendiente hasta que el propietario del proyecto de Supabase:

1. Revoque la clave de Groq que estuvo expuesta.
2. Cree una clave nueva.
3. Guarde esa clave como secreto `GROQ_API_KEY`.
4. Despliegue la Edge Function `analyze-ticket`.

Las instrucciones están en:

- `GUIA_SUBIR_GITHUB.md`
- `PENDIENTE_SUPABASE.md`
- `CAMBIOS_REALIZADOS.md`

## Ejecutar la aplicación web

```bash
npm install
npm start
```

## Preparar Android Studio

```bash
npm run build
npx cap sync android
npx cap open android
```

La carpeta web generada dentro de Android no se guarda en Git; `npx cap sync android` la vuelve a crear.
