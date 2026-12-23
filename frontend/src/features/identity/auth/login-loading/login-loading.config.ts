/**
 * TEMPORAL — solo para revisar visualmente la pantalla de carga.
 *
 * Fuerza un mínimo de 5 segundos desde que se envía el login, aunque la
 * petición termine antes. Ponerlo en 0 restaura el comportamiento normal:
 * la pantalla se muestra únicamente mientras la petición está en curso.
 *
 * La navegación posterior al login ya está coordinada con este valor, así que
 * cambiarlo a 0 no requiere modificar ningún otro archivo.
 */
export const LOGIN_LOADING_MIN_MS = 2500;
