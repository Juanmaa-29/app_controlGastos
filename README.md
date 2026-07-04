# Gasto Fácil

Aplicación móvil y web para registrar, consultar y visualizar gastos. Está desarrollada con Ionic, Angular, Capacitor y Supabase. que ademas permite registrar gastos con el escaneo de tickets o imagenes a traves de una IA

El proyecto fue construido con una arquitectura preparada para funcionar como:

- Aplicación web responsiva.
- Aplicación web progresiva (PWA).
- Aplicación móvil Android mediante Capacitor.
- Cliente conectado a Supabase para autenticación 
- Solución extensible con funciones serverless para integraciones privadas.

## Tecnologías principales

## Tecnologías utilizadas

| Área | Tecnología |
|---|---|
| Frontend | Angular 20, Ionic 8, TypeScript, SCSS |
| Aplicación móvil | Capacitor 8, Android Studio |
| Backend as a Service | Supabase |
| Autenticación | Supabase Auth |
| Base de datos | PostgreSQL mediante Supabase |
| Funciones serverless | Supabase Edge Functions con Deno |
| Inteligencia artificial | Groq API mediante función segura |
| Iconografía | Ionicons |
| Calidad | ESLint, Jasmine, Karma |
| PWA | Angular Service Worker y Web App Manifest |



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
