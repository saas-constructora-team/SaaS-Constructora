# MEMORY — SaaS Constructora

Registro de contexto para continuar el trabajo en futuras sesiones.  
Última actualización: 2026-12-20.

## Estado del árbol (observado)

Al trabajar la pantalla de carga de login ya existían cambios previos no hechos en esta sesión:
- `frontend/src/app/core/private-shell.component.ts` (modificado, M)
- `frontend/src/app/core/confirm-dialog/confirm-dialog.component.ts` (nuevo, untracked)
- `pruebacommit.txt` (untracked, en raíz)

Estos archivos **no** fueron modificados por la implementación de la pantalla de carga.

## 1) Pop-up de confirmación de cierre de sesión (trabajo previo en el árbol)

### Archivos
- `frontend/src/app/core/confirm-dialog/confirm-dialog.component.ts` (nuevo, standalone)
- `frontend/src/app/core/private-shell.component.ts` (integración)

### Qué hace
- `ConfirmDialogComponent` es un diálogo de confirmación reutilizable basado en `UiDialogComponent`.
- Inputs: `title`, `message`, `confirmLabel`, `cancelLabel`, `busy`.
- Outputs: `confirm`, `cancel`.
- UI: mensaje + botones “Cancelar” (secundario) y acción principal (peligro, rojo `#b42318`). Animación de aparición/backdrop con soporte `prefers-reduced-motion`.
- En `PrivateShellComponent`:
  - El botón “Cerrar sesión” ya no llama directo a `logout()`, llama a `requestLogout()`.
  - `requestLogout()` cierra menús/sidebar y abre `logoutConfirmOpen = true`.
  - El template renderiza `<app-confirm-dialog>` cuando `logoutConfirmOpen` es `true`, con:
    - título: `Cerrar sesión`
    - mensaje: `¿Deseas cerrar tu sesión? Se cerrará tu acceso actual en este dispositivo.`
    - confirmar: `confirmLogout()` → cierra el diálogo y ejecuta `logout()`
    - cancelar/cerrar: `closeLogoutConfirm()`
  - `logout()` real sigue igual: `this.auth.logout()` + navegación a `/login` con `replaceUrl`.

## 2) Pantalla de carga al iniciar sesión (implementada en esta sesión)

Objetivo: mostrar una pantalla de carga con identidad visual de la SaaS (“SaaS Constructora”) al iniciar sesión, no genérica, reutilizando el branding del panel de auth.

### Archivos creados/modificados
- **Nuevo:** `frontend/src/app/auth/login-loading/login-loading.component.ts`
  - Componente standalone `LoginLoadingComponent` (`app-login-loading`).
  - Pantalla full-screen blanca (`var(--auth-white)`), tipografía Inter, tokens de auth (`--auth-*`).
  - Contenido centrado arriba (padding-top `clamp(5rem, 12vh, 7.5rem)`): wordmark de la app, bloque de texto, barra de progreso y estado.
  - Usa `<app-auth-brand-lockup [showMark]="false" />` (solo nombre, sin icono de edificio).
  - Copy: “ACCESO SEGURO” / “Abriendo tu obra” / “Estamos alineando tus proyectos, equipos y permisos.”
  - Barra de progreso independiente (ancho fijo `min(24rem, 100%)`, `flex: 0 0 auto`, alto 3px, relleno azul degradado con marcador naranja). **Separada** del texto de estado para que el cambio de texto no altere el ancho de la barra.
  - Texto de estado (fases rotativas) en su propio contenedor `loading-status` (`min-height`, ancho fijo igual a la barra): `Verificando credenciales` → `Abriendo tu espacio de trabajo` → `Sincronizando proyectos` (rotan cada 1200 ms, con cleanup en `ngOnDestroy`).
  - Fondo decorativo: plano/blueprint SVG centrado detrás del contenido (`loading-bg`, opacidad baja) + ondas tipo radar/agua (`loading-ripple`, 3 círculos expandiéndose desde el centro con borde azul muy sutil `rgba(37, 99, 235, 0.12)`, animación `loading-ripple` 4.8s, delays escalonados). Decoración `aria-hidden`.
  - Footer: “PLANIFICA · COORDINA · CONSTRUYE”.
  - Respeta `prefers-reduced-motion: reduce` (barra fija y ondas ocultas).

- **Nuevo:** `frontend/src/app/auth/login-loading/login-loading.config.ts`
  - `export const LOGIN_LOADING_MIN_MS = 5000;`
  - **TEMPORAL**: fuerza que la pantalla de carga dure mínimo 5 s para poder revisarla visualmente.

- **Nuevo:** `frontend/src/app/auth/components/auth-brand-lockup.component.ts`
  - Componente standalone compartido `AuthBrandLockupComponent` (`app-auth-brand-lockup`).
  - Extrae el lockup (SVG edificio + wordmark “SaaS / Constructora / GESTIÓN DE OBRA”) que antes estaba duplicado/embebido en el panel de auth.
  - Input `showMark = true` (permite ocultar el icono; la pantalla de carga lo oculta).
  - Estilos tematizables por CSS custom properties (`--lockup-ink`, `--lockup-accent`, `--lockup-meta`, tamaños, etc.) para usarse sobre fondo oscuro (panel auth) o claro (pantalla de carga).
  - Incluye ajuste responsive (<=760px) que antes vivía en `styles.css`.

- **Modificado:** `frontend/src/app/auth/auth.component.ts`
  - Importa y usa `AuthBrandLockupComponent` en el panel lateral (reemplaza el markup inline del lockup).
  - Añade `loginBusy` signal y enlaza `<app-login (authenticatingChange)="loginBusy.set($event)">`.
  - La navegación automática por sesión activa (`effect`) ahora se condiciona a `!this.loginBusy()` para no navegar mientras la pantalla de carga temporal está activa.

- **Modificado:** `frontend/src/app/auth/login.component.ts`
  - Importa `LoginLoadingComponent` y `LOGIN_LOADING_MIN_MS`.
  - Añade `@Output() authenticatingChange`.
  - Añade `showLoading` signal y render condicional `<app-login-loading />`.
  - **Comportamiento clave:** la pantalla de carga se muestra **solo cuando el login es exitoso** (`next` de `auth.login()` / `auth.google()`), no al enviar el formulario. Mientras la petición está en curso solo se ve el estado normal del form (`loading`); si hay error (`error`) se muestra el mensaje de error en el login y **no** aparece la pantalla de carga.
  - Al éxito: `startLoading()` pone `showLoading=true`, emite `authenticatingChange=true`, y si `LOGIN_LOADING_MIN_MS > 0` programa un timeout para apagarla y emitir `false` (lo que permite la navegación del `AuthComponent`). Si el valor es 0, no se agenda timer (la navegación ocurre por el flujo normal de sesión).
  - Limpia `loadingTimer` en `ngOnDestroy`.

- **Modificado:** `frontend/src/styles.css`
  - Se eliminaron las reglas del lockup que quedaron movidas al componente compartido (`.auth-brand-lockup`, `.auth-brand-mark`, `.auth-brand-wordmark` y sus media queries específicas), evitando duplicación.

### Cómo quitar el retardo temporal de 5 s
- Editar `frontend/src/app/auth/login-loading/login-loading.config.ts` y poner:
  - `export const LOGIN_LOADING_MIN_MS = 0;`
- No requiere tocar `login.component.ts` ni `auth.component.ts`: con `0` no se agenda el timer; la pantalla se mostró solo tras éxito y la navegación/estado siguen coherentes (el flag se emite en `startLoading()`).

### Notas de verificación
- `npm run build` (frontend) compila correctamente.
- Advertencias de build observadas (preexistentes, no causadas por estos cambios): budget inicial excedido y budgets de CSS excedidos en `account.component.ts` y `users/user-management.component.ts`.

### Detalles de ubicación (referencia rápida)
- Ruta login: `/login` → `AuthComponent` (`frontend/src/app/app.routes.ts`).
- Formulario login: `frontend/src/app/auth/login.component.ts`.
- Auth API/servicio: `frontend/src/app/auth/auth.service.ts` (`login()`, manejo de sesión).
- Layout/panel marca auth: `frontend/src/app/auth/auth.component.ts`.
