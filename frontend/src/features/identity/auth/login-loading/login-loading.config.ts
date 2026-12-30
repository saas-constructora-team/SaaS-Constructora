import { InjectionToken } from '@angular/core';

/**
 * Tiempo mínimo que se muestra la pantalla de carga tras enviar el login.
 *
 * En 0 la pantalla se muestra únicamente mientras la petición está en curso y
 * la navegación al destino protegido se inicia en cuanto se resuelve la sesión.
 * En tests se puede sobreescribir a 0 para no esperar temporizadores reales.
 */
export const LOGIN_LOADING_MIN_MS = new InjectionToken<number>('LOGIN_LOADING_MIN_MS', {
  providedIn: 'root',
  factory: () => 2500
});
