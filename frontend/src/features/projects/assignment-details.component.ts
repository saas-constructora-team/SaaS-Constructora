import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { UiDialogComponent } from '@shared/components/ui-dialog.component';
import { ProjectAssignment } from '@contracts/project';

/** Only displays already-authorized assignment data. No personnel lookup or identity joins. */
@Component({
  selector: 'app-assignment-details',
  standalone: true,
  imports: [CommonModule, UiDialogComponent],
  template: `<app-ui-dialog
    title="Información del usuario asignado"
    [returnFocusTo]="returnFocusTo"
    (closed)="closed.emit()"
  >
    <dl>
      <dt>Nombre</dt>
      <dd>{{ assignment.userFullName || 'No disponible' }}</dd>
      <dt>Correo</dt>
      <dd>{{ assignment.userEmail || 'No disponible' }}</dd>
      <dt>Rol en la empresa</dt>
      <dd>{{ assignment.userRole || 'No disponible' }}</dd>
      <dt>Rol en el proyecto</dt>
      <dd>{{ assignment.projectRole || 'No disponible' }}</dd>
      <dt>Fecha de asignación</dt>
      <dd>{{ assignment.assignedAt ? (assignment.assignedAt | date: 'medium') : 'No disponible' }}</dd>
    </dl>
    <button type="button" (click)="closed.emit()">Cerrar ficha</button>
  </app-ui-dialog>`,
  styles: [
    `
      dl {
        display: grid;
        gap: 8px;
      }
      dt {
        color: var(--sage-text-secondary);
        font-size: 13px;
      }
      dd {
        margin: 0 0 12px;
        overflow-wrap: anywhere;
      }
      button {
        padding: 10px 18px;
        border: 1px solid var(--sage-separator);
        border-radius: var(--sage-radius-pill);
        background: var(--sage-surface-accent);
        color: var(--sage-text-primary);
        font: inherit;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid var(--sage-accent);
      }
    `
  ]
})
export class AssignmentDetailsComponent {
  @Input({ required: true }) assignment!: ProjectAssignment;
  @Input() returnFocusTo: HTMLElement | null = null;
  @Output() closed = new EventEmitter<void>();
}
