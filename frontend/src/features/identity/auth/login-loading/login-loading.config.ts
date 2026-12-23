/**
 * Tiempo mínimo que se muestra la pantalla de carga tras enviar el login.
 *
 * En 0 la pantalla se muestra únicamente mientras la petición está en curso y
 * la navegación al destino protegido se inicia en cuanto se resuelve la sesión.
 * Si se sube temporalmente para revisar la pantalla de carga, la navegación
 * posterior al login espera a que termine este periodo.
 */
export const LOGIN_LOADING_MIN_MS = 0;
