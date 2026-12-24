import { CommonModule } from '@angular/common';
import {
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnInit,
  Output,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { from, of, catchError, concatMap, finalize, tap } from 'rxjs';
import { AuthService } from '@features/identity';
import { PermissionService } from '@features/identity';
import { safeHttpError } from '@shared/api/api-error';
import { UiDialogComponent } from '@shared/components/ui-dialog.component';
import { InventoryService } from '@features/inventory';
import { InventoryMaterial } from '@features/inventory';
import { finiteNumber, notBlank } from '@shared/utils/form-validators';
import { Task } from './task.model';
import { TaskAttachment, taskFileError } from './task-attachment.model';
import { TaskService } from './task.service';

interface UploadRow {
  file: File;
  status: 'pending' | 'uploading' | 'done' | 'failed';
  error?: string;
  uncertain?: boolean;
}

@Component({
  selector: 'app-task-resources',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, UiDialogComponent],
  templateUrl: './task-resources.component.html',
  styleUrl: './task-resources.component.css'
})
export class TaskResourcesComponent implements OnInit {
  @Input({ required: true }) task!: Task;
  @Input() initialFiles: File[] = [];
  /** Successful creation is evidence of upload authorization only for this opening/session. */
  @Input() createdNow = false;
  @Output() closed = new EventEmitter<void>();
  private readonly api = inject(TaskService);
  private readonly inventory = inject(InventoryService);
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(PermissionService);
  private readonly scope = this.auth.session();
  private readonly destroyRef = inject(DestroyRef);
  readonly attachments = signal<TaskAttachment[]>([]);
  readonly attachmentsLoading = signal(false);
  readonly attachmentsError = signal<string | null>(null);
  readonly uploads = signal<UploadRow[]>([]);
  readonly uploading = signal(false);
  readonly uploadDenied = signal(false);
  readonly fileError = signal<string | null>(null);
  readonly downloading = signal<string | null>(null);
  readonly materials = signal<InventoryMaterial[]>([]);
  readonly materialsLoading = signal(false);
  readonly materialsError = signal<string | null>(null);
  readonly page = signal(0);
  readonly totalPages = signal(0);
  readonly consuming = signal(false);
  readonly consumptionDenied = signal(false);
  readonly consumptionError = signal<string | null>(null);
  readonly consumptionSuccess = signal<string | null>(null);
  readonly uncertainConsumption = signal(false);
  private pendingConsumption: { signature: string; key: string } | null = null;
  private readonly fb = inject(FormBuilder);
  readonly consumption = this.fb.nonNullable.group({
    materialId: ['', Validators.required],
    quantity: this.fb.control<number | null>(null, [
      finiteNumber(),
      Validators.min(0.0001),
      Validators.pattern(/^\d{1,15}(\.\d{1,4})?$/)
    ]),
    reason: ['', [notBlank, Validators.maxLength(2000)]],
    confirmed: [false, Validators.requiredTrue]
  });
  readonly canUpload = computed(() => {
    const state = this.permissions.taskResourceCapability('canCreateTasks');
    return this.inScope() && !this.uploadDenied() && (state === 'granted' || (this.createdNow && state === 'unknown'));
  });
  readonly canViewMaterials = computed(
    () => this.inScope() && this.permissions.taskResourceCapability('canViewInventory') === 'granted'
  );
  readonly canConsume = computed(
    () =>
      this.canViewMaterials() &&
      !this.consumptionDenied() &&
      this.permissions.taskResourceCapability('canRegisterInventoryConsumption') === 'granted'
  );

  constructor() {
    effect(() => {
      if (this.auth.session() !== this.scope) this.closed.emit();
    });
  }
  private inScope(): boolean {
    return !!this.scope && this.auth.session() === this.scope;
  }
  ngOnInit(): void {
    if (!this.inScope()) return;
    this.refreshAttachments();
    if (this.canViewMaterials()) this.loadMaterials();
    if (this.initialFiles.length) {
      if (this.canUpload()) this.selectFiles(this.initialFiles);
      else
        this.uploads.set(
          this.initialFiles.map(file => ({
            file,
            status: 'failed',
            error:
              'No se pudo confirmar el permiso para subir este archivo. La tarea sí se creó; adjunta los archivos cuando el permiso esté confirmado.'
          }))
        );
    }
  }
  refreshAttachments(): void {
    if (!this.inScope()) return;
    this.attachmentsLoading.set(true);
    this.attachmentsError.set(null);
    this.api
      .listAttachments(this.task.projectId, this.task.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: rows => {
          if (!this.inScope()) return;
          this.attachments.set([...new Map([...this.attachments(), ...rows].map(row => [row.id, row])).values()]);
          this.attachmentsLoading.set(false);
        },
        error: error => {
          this.attachmentsLoading.set(false);
          if (this.inScope()) this.attachmentsError.set(safeHttpError(error));
        }
      });
  }
  filesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectFiles(Array.from(input.files ?? []));
    input.value = '';
  }
  private selectFiles(files: File[]): void {
    if (!this.canUpload() || this.uploading()) return;
    this.fileError.set(taskFileError(files));
    if (this.fileError()) return;
    const rows: UploadRow[] = files.map(file => ({ file, status: 'pending' }));
    this.uploads.update(current => [...current, ...rows]);
    this.runUploads(rows);
  }
  retryUpload(row: UploadRow): void {
    if (!this.canUpload() || this.uploading() || row.status !== 'failed') return;
    if (
      row.uncertain &&
      !window.confirm(
        'La respuesta anterior no pudo confirmarse. Revisa los adjuntos antes de reintentar, porque el archivo podría duplicarse. ¿Deseas continuar?'
      )
    )
      return;
    this.runUploads([row]);
  }
  private updateUpload(row: UploadRow, patch: Partial<UploadRow>): void {
    Object.assign(row, patch);
    this.uploads.update(current => [...current]);
  }
  private runUploads(rows: UploadRow[]): void {
    if (!rows.length) return;
    this.uploading.set(true);
    from(rows)
      .pipe(
        concatMap(row => {
          if (!this.canUpload()) {
            this.updateUpload(row, {
              status: 'failed',
              error: 'No se pudo confirmar el permiso para subir este archivo.'
            });
            return of(null);
          }
          this.updateUpload(row, { status: 'uploading', error: undefined });
          return this.api.uploadAttachment(this.task.projectId, this.task.id, row.file).pipe(
            tap(attachment => {
              if (!this.inScope()) return;
              this.attachments.update(current => [
                ...new Map([...current, attachment].map(item => [item.id, item])).values()
              ]);
              this.updateUpload(row, { status: 'done', uncertain: false });
            }),
            catchError(error => {
              if (error.status === 403) this.uploadDenied.set(true);
              this.updateUpload(row, {
                status: 'failed',
                error: safeHttpError(error),
                uncertain: error.status === 0 || error.status >= 500
              });
              return of(null);
            })
          );
        }),
        finalize(() => this.uploading.set(false)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe();
  }
  download(attachment: TaskAttachment): void {
    if (!this.inScope() || this.downloading()) return;
    this.downloading.set(attachment.id);
    this.attachmentsError.set(null);
    this.api
      .downloadAttachment(this.task.projectId, this.task.id, attachment.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: blob => {
          this.downloading.set(null);
          if (!this.inScope()) return;
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = attachment.originalName;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 0);
        },
        error: () => {
          this.downloading.set(null);
          if (this.inScope()) this.attachmentsError.set('No se pudo descargar el archivo. Inténtalo nuevamente.');
        }
      });
  }
  loadMaterials(page = this.page()): void {
    if (!this.canViewMaterials() || this.materialsLoading()) return;
    this.materialsLoading.set(true);
    this.materialsError.set(null);
    this.inventory
      .listMaterials(this.task.projectId, page)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: result => {
          if (!this.inScope()) return;
          this.materials.set(result.materials.filter(material => material.projectId === this.task.projectId));
          this.page.set(page);
          this.totalPages.set(result.totalPages);
          this.materialsLoading.set(false);
        },
        error: error => {
          this.materialsLoading.set(false);
          if (this.inScope()) this.materialsError.set(safeHttpError(error));
        }
      });
  }
  selectedMaterial(): InventoryMaterial | undefined {
    return this.materials().find(item => item.id === this.consumption.controls.materialId.value);
  }
  consume(): void {
    if (!this.canConsume() || this.consuming() || this.materialsLoading()) return;
    this.consumption.markAllAsTouched();
    if (this.consumption.invalid) return;
    const values = this.consumption.getRawValue();
    const material = this.selectedMaterial();
    if (!material || values.quantity === null) return;
    if (!this.uncertainConsumption() && values.quantity > material.quantityAvailable) {
      this.consumptionError.set('La cantidad supera las existencias disponibles.');
      return;
    }
    const body = {
      quantity: values.quantity,
      reason: values.reason.trim(),
      stageId: this.task.stageId,
      taskId: this.task.id
    };
    const signature = JSON.stringify({ ...body, materialId: material.id });
    if (!this.pendingConsumption || this.pendingConsumption.signature !== signature)
      this.pendingConsumption = { signature, key: crypto.randomUUID() };
    this.consuming.set(true);
    this.consumptionError.set(null);
    this.consumptionSuccess.set(null);
    this.inventory
      .consumeForTask(this.task.projectId, this.task.id, material.id, {
        ...body,
        idempotencyKey: this.pendingConsumption.key
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (!this.inScope()) return;
          this.consuming.set(false);
          this.uncertainConsumption.set(false);
          this.pendingConsumption = null;
          this.consumption.reset();
          this.consumptionSuccess.set('Consumo registrado. Las existencias se actualizarán desde el servidor.');
          this.loadMaterials();
        },
        error: error => {
          this.consuming.set(false);
          if (!this.inScope()) return;
          if (error.status === 403) this.consumptionDenied.set(true);
          this.uncertainConsumption.set(error.status === 0 || error.status >= 500);
          this.consumptionError.set(
            error.status === 409 && error.error?.code === 'INSUFFICIENT_STOCK'
              ? 'No hay existencias suficientes. Revisa la cantidad actualizada.'
              : safeHttpError(error)
          );
          if (error.status === 409) this.loadMaterials();
        }
      });
  }
}
