import { Component, EventEmitter, Input, Output } from '@angular/core';
import { UiDialogComponent } from '../ui-dialog.component';

/**
 * Ventana emergente de confirmación reutilizable.
 * El llamador decide qué acción ejecutar al confirmar.
 */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [UiDialogComponent],
  template: `
    <app-ui-dialog [title]="title" [busy]="busy" (closed)="cancelled.emit()">
      <p class="confirm-message">{{ message }}</p>
      <div class="confirm-actions">
        <button type="button" class="confirm-btn confirm-btn--secondary" [disabled]="busy" (click)="cancelled.emit()">
          {{ cancelLabel }}
        </button>
        <button type="button" class="confirm-btn confirm-btn--danger" [disabled]="busy" (click)="confirm.emit()">
          {{ confirmLabel }}
        </button>
      </div>
    </app-ui-dialog>
  `,
  styles: [
    `
      :host ::ng-deep dialog {
        animation: confirm-dialog-appear 120ms ease-out both;
      }
      :host ::ng-deep dialog::backdrop {
        animation: confirm-dialog-backdrop 120ms ease-out both;
      }
      :host ::ng-deep dialog header button {
        border: none;
        background: transparent;
        border-radius: 0;
        padding: 0;
      }
      @keyframes confirm-dialog-appear {
        from {
          opacity: 0;
          transform: scale(0.94) translateY(12px);
        }
        to {
          opacity: 1;
          transform: scale(1) translateY(0);
        }
      }
      @keyframes confirm-dialog-backdrop {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }
      @media (prefers-reduced-motion: reduce) {
        :host ::ng-deep dialog,
        :host ::ng-deep dialog::backdrop {
          animation: none;
        }
      }
      .confirm-message {
        margin: 0;
        color: var(--sage-text-secondary);
        font: 400 15px/24px var(--sage-font-display);
      }
      .confirm-actions {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 24px;
      }
      .confirm-btn {
        min-height: 44px;
        padding: 10px 18px;
        border-radius: var(--sage-radius-pill);
        border: 1px solid var(--sage-separator);
        font: 500 14px/1.4 var(--sage-font-display);
        cursor: pointer;
        transition:
          background-color 160ms ease,
          border-color 160ms ease,
          opacity 160ms ease;
      }
      .confirm-btn:focus-visible {
        outline: 2px solid var(--sage-accent);
        outline-offset: 2px;
      }
      .confirm-btn:disabled {
        opacity: 0.6;
        cursor: wait;
      }
      .confirm-btn--secondary {
        background: var(--sage-surface);
        color: var(--sage-text-primary);
      }
      .confirm-btn--secondary:hover:not(:disabled) {
        background: var(--sage-surface-alt);
      }
      .confirm-btn--danger {
        background: var(--sage-status-negative);
        border-color: var(--sage-status-negative);
        color: var(--sage-surface);
      }
      .confirm-btn--danger:hover:not(:disabled) {
        background: var(--sage-status-negative);
        border-color: var(--sage-status-negative);
      }
    `
  ]
})
export class ConfirmDialogComponent {
  @Input() title = 'Confirmar acción';
  @Input() message = '¿Deseas continuar?';
  @Input() confirmLabel = 'Confirmar';
  @Input() cancelLabel = 'Cancelar';
  @Input() busy = false;
  @Output() confirm = new EventEmitter<void>();
  @Output() cancelled = new EventEmitter<void>();
}
