import { DOCUMENT, CommonModule } from '@angular/common';
import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, ViewChild, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InventoryMaterial, InventoryOperation } from './inventory.model';
import { finiteNumber, notBlank, purchaseDate } from './inventory.validators';

@Component({
  selector: 'app-inventory-operation-form', standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './inventory-operation-form.component.html',
  styleUrl: './inventory.css'
})
export class InventoryOperationFormComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() mode: InventoryOperation = 'material';
  @Input() materials: readonly InventoryMaterial[] = [];
  @Input() returnFocusTo: HTMLElement | null = null;
  @ViewChild('dialog', { static: true }) private dialog!: ElementRef<HTMLDialogElement>;
  private readonly document = inject(DOCUMENT);
  private previousFocus: HTMLElement | null = null;
  private readonly scrollStyles: { style: CSSStyleDeclaration; property: string; value: string; priority: string }[] = [];
  @Output() readonly closed = new EventEmitter<void>();
  private readonly fb = inject(FormBuilder);
  readonly notice = signal<string | null>(null);
  readonly form = this.fb.group({
    name: [''], description: [''], category: [''], unit: [''], materialId: [''],
    quantity: this.fb.control<number | null>(null, finiteNumber()),
    unitPrice: this.fb.control<number | null>(null), purchasedOn: [''], reason: [''], notes: ['']
  }, { validators: group => {
    const quantity = group.get('quantity')?.value;
    const materialId = group.get('materialId')?.value;
    const material = this.materials.find(item => item.id === materialId);
    if (this.mode !== 'material' && materialId && !material) return { unavailableMaterial: true };
    if (this.mode === 'consumption' && material && typeof quantity === 'number' && quantity > material.quantityAvailable) {
      return { insufficientStock: true };
    }
    const price = group.get('unitPrice')?.value;
    return this.mode !== 'consumption' && typeof quantity === 'number' && typeof price === 'number'
      && !Number.isFinite(quantity * price) ? { totalOverflow: true } : null;
  } });
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  readonly selectedMaterial = computed(() => this.materials.find(item => item.id === this.values().materialId));
  readonly total = computed(() => {
    const { quantity, unitPrice } = this.values();
    return typeof quantity === 'number' && Number.isFinite(quantity) && quantity > 0
      && typeof unitPrice === 'number' && Number.isFinite(unitPrice) && unitPrice >= 0
      && Number.isFinite(quantity * unitPrice) ? quantity * unitPrice : null;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.notice.set(null));
  }

  ngAfterViewInit(): void {
    this.previousFocus = this.returnFocusTo ?? this.document.activeElement as HTMLElement | null;
    this.dialog.nativeElement.showModal();
    // Lock both possible document scroll roots, preserving their existing inline settings.
    for (const element of [this.document.documentElement, this.document.body]) {
      for (const property of ['overflow-x', 'overflow-y']) {
        const style = element.style;
        this.scrollStyles.push({ style, property, value: style.getPropertyValue(property), priority: style.getPropertyPriority(property) });
        style.setProperty(property, 'hidden');
      }
    }
    this.dialog.nativeElement.querySelector<HTMLElement>('#inventory-form-title')?.focus({ preventScroll: true });
  }

  close(event?: Event): void {
    event?.preventDefault(); // Native Escape cancellation follows the same Angular teardown path.
    this.releaseModal();
    this.closed.emit();
  }

  handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') { this.close(event); return; }
    if (event.key !== 'Tab') return;
    const elements = Array.from(this.dialog.nativeElement.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter(element => element.tabIndex >= 0 && element.getClientRects().length > 0);
    const first = elements[0]; const last = elements[elements.length - 1];
    const current = this.document.activeElement;
    if (!first) { event.preventDefault(); return; }
    if (!elements.includes(current as HTMLElement) || (event.shiftKey ? current === first : current === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  ngOnDestroy(): void { this.releaseModal(); }

  private releaseModal(): void {
    if (this.dialog?.nativeElement.open) this.dialog.nativeElement.close();
    for (const { style, property, value, priority } of this.scrollStyles.splice(0)) {
      if (value) style.setProperty(property, value, priority);
      else style.removeProperty(property);
    }
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  ngOnChanges(): void {
    const controls = this.form.controls;
    for (const key of ['name', 'description', 'category', 'unit'] as const) {
      controls[key].setValidators(this.mode === 'material' ? notBlank : null);
    }
    controls.materialId.setValidators(this.mode !== 'material' ? notBlank : null);
    controls.reason.setValidators(this.mode === 'consumption' ? notBlank : null);
    controls.unitPrice.setValidators(this.mode !== 'consumption' ? finiteNumber(true) : null);
    controls.purchasedOn.setValidators(this.mode !== 'consumption' ? purchaseDate : null);
    // Nothing is stored; changing operation discards the unsaved local draft.
    this.form.reset();
    this.notice.set(null);
  }

  invalid(key: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[key];
    return control.invalid && (control.touched || control.dirty);
  }

  message(key: keyof typeof this.form.controls): string {
    const control = this.form.controls[key];
    if (control.hasError('required')) return 'Este campo es obligatorio.';
    if (key === 'purchasedOn') return 'Introduce una fecha válida.';
    return key === 'unitPrice' ? 'Introduce un precio válido, mayor o igual a cero.' : 'Introduce una cantidad válida, mayor que cero.';
  }

  review(): void {
    this.form.markAllAsTouched();
    this.notice.set(this.form.valid ? 'Datos revisados. No se guardó ninguna operación.' : 'Revisa los campos indicados.');
  }
}
