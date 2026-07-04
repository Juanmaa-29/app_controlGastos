# Configuración pendiente de Supabase y Groq

Este procedimiento debe hacerlo una persona con acceso al proyecto de Supabase y a la cuenta de Groq del equipo.

## Información que ya está preparada

- Función: `supabase/functions/analyze-ticket/index.ts`
- Nombre del secreto esperado: `GROQ_API_KEY`
- Nombre de la función remota: `analyze-ticket`
- Project Ref detectado en la configuración actual: `srniygqcanafdszqquyo`

El Project Ref no es una contraseña. Para desplegar sí se necesita iniciar sesión con una cuenta que tenga permisos en ese proyecto.

## 1. Revocar la clave antigua

La clave que estuvo escrita en el frontend debe considerarse comprometida. El propietario de la cuenta de Groq debe eliminarla y generar una nueva.

La nueva clave no debe enviarse por chat ni pegarse en archivos de `src/`.

## 2. Opción recomendada: configurar mediante CLI

Desde la raíz del repositorio:

```powershell
npx supabase@latest login
npx supabase@latest link --project-ref srniygqcanafdszqquyo
npx supabase@latest secrets set GROQ_API_KEY="NUEVA_CLAVE_DE_GROQ"
npx supabase@latest functions deploy analyze-ticket
```

Después de establecer el secreto no es necesario guardarlo en el repositorio.

## 3. Comprobar el despliegue

Ejecuta la aplicación:

```powershell
npm install
npm start
```

Después:

1. Inicia sesión.
2. Abre el escáner.
3. Selecciona una imagen de ticket.
4. Presiona **Analizar con IA**.
5. Confirma que se completen los mismos campos que antes.

## 4. Actualizar Android después de habilitar la función

```powershell
npm run build
npx cap sync android
npx cap open android
```

No es necesario colocar la clave de Groq dentro de Android Studio.

## 5. Pruebas locales opcionales de la Edge Function

Copia:

```text
supabase/functions/.env.example
```

como:

```text
supabase/functions/.env
```

Y coloca temporalmente la clave nueva en ese archivo. La ruta real está ignorada por Git y nunca debe agregarse al repositorio.
