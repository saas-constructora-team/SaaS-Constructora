import { EffectRef, Injectable, effect, untracked } from '@angular/core';
import Swal, { SweetAlertIcon } from 'sweetalert2';

export type SageAlertTone = 'success' | 'error' | 'info' | 'warning';

export interface SageConfirmOptions {
  title: string;
  text?: string;
  confirmText?: string;
  cancelText?: string;
}

/**
 * Notificaciones del sistema Sage sobre SweetAlert2. `buttonsStyling: false`
 * desactiva los estilos propios de la librería: el aspecto sale de las clases
 * `.sage-swal-*` y `.sage-btn--*` definidas en los estilos globales.
 */
@Injectable({ providedIn: 'root' })
export class SageAlertService {
  private readonly dialog = Swal.mixin({
    buttonsStyling: false,
    customClass: {
      popup: 'sage-swal-popup',
      actions: 'sage-swal-actions',
      confirmButton: 'sage-btn--primary',
      cancelButton: 'sage-btn--ghost'
    }
  });

  private readonly toaster = Swal.mixin({
    buttonsStyling: false,
    toast: true,
    position: 'top-end',
    showConfirmButton: false,
    timer: 4500,
    customClass: { popup: 'sage-swal-toast' }
  });

  /** Pide confirmación; resuelve `true` solo si el usuario confirma. */
  async confirm(options: SageConfirmOptions): Promise<boolean> {
    const result = await this.dialog.fire({
      icon: 'warning',
      title: options.title,
      text: options.text,
      showCancelButton: true,
      confirmButtonText: options.confirmText ?? 'Confirmar',
      cancelButtonText: options.cancelText ?? 'Cancelar',
      reverseButtons: true,
      focusCancel: true
    });
    return result.isConfirmed;
  }

  /** Aviso breve no bloqueante en la esquina superior derecha. */
  toast(tone: SageAlertTone, message: string, title?: string): void {
    void this.toaster.fire({
      icon: tone as SweetAlertIcon,
      title: title ?? message,
      text: title ? message : undefined
    });
  }

  /**
   * Muestra un toast cada vez que `source` pasa a un mensaje no vacío.
   * Debe llamarse en un contexto de inyección (constructor o inicializador de campo).
   */
  toastOnMessage(source: () => string | null | undefined, tone: SageAlertTone, title?: string): EffectRef {
    return effect(() => {
      const message = source();
      if (message) {
        untracked(() => this.toast(tone, message, title));
      }
    });
  }
}
