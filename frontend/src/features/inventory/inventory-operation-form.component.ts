import { DOCUMENT, CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { toSignal, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InventoryMaterial, InventoryOperation, InventoryOperationDraft } from './inventory.model';
import { finiteNumber, notBlank, purchaseDate } from '@shared/utils/form-validators';

@Component({
  selector: 'app-inventory-operation-form',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './inventory-operation-form.component.html',
  styleUrl: './inventory.css'
})
export class InventoryOperationFormComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input() mode: InventoryOperation = 'material';
  @Input() materials: readonly InventoryMaterial[] = [];
  @Input() initialMaterialId: string | null = null;
  @Input() saving = false;
  @Input() errorMessage: string | null = null;
  @Input() returnFocusTo: HTMLElement | null = null;
  @ViewChild('dialog', { static: true }) private dialog!: ElementRef<HTMLDialogElement>;
  private readonly document = inject(DOCUMENT);
  private previousFocus: HTMLElement | null = null;
  private readonly scrollStyles: { style: CSSStyleDeclaration; property: string; value: string; priority: string }[] =
    [];
  @Output() readonly closed = new EventEmitter<void>();
  @Output() readonly save = new EventEmitter<InventoryOperationDraft>();
  private readonly fb = inject(FormBuilder);
  readonly notice = signal<string | null>(null);
  readonly form = this.fb.group(
    {
      name: [''],
      description: [''],
      category: [''],
      unit: [''],
      materialId: [''],
      quantity: this.fb.control<number | null>(null),
      unitPrice: this.fb.control<number | null>(null),
      amount: this.fb.control<number | null>(null),
      purchasedOn: [''],
      reason: [''],
      notes: ['']
    },
    {
      validators: group => {
        if (this.mode === 'purchase' || this.mode === 'consumption') {
          const materialId = group.get('materialId')?.value;
          const material = this.materials.find(item => item.id === materialId);
          if (materialId && !material) return { unavailableMaterial: true };
          if (this.mode === 'consumption' && material) {
            const quantity = group.get('quantity')?.value;
            if (typeof quantity === 'number' && quantity > material.quantityAvailable) {
              return { insufficientStock: true };
            }
          }
        }
        if (this.mode === 'material' || this.mode === 'purchase') {
          const quantity = group.get('quantity')?.value;
          const price = group.get('unitPrice')?.value;
          if (typeof quantity === 'number' && typeof price === 'number' && !Number.isFinite(quantity * price)) {
            return { totalOverflow: true };
          }
        }
        return null;
      }
    }
  );
  private readonly values = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  readonly selectedMaterial = computed(() => this.materials.find(item => item.id === this.values().materialId));
  readonly total = computed(() => {
    const { quantity, unitPrice } = this.values();
    return typeof quantity === 'number' &&
      Number.isFinite(quantity) &&
      quantity > 0 &&
      typeof unitPrice === 'number' &&
      Number.isFinite(unitPrice) &&
      unitPrice >= 0 &&
      Number.isFinite(quantity * unitPrice)
      ? quantity * unitPrice
      : null;
  });
  readonly moneyAmount = computed(() => {
    const amount = this.values().amount;
    return typeof amount === 'number' && Number.isFinite(amount) && amount > 0 ? amount : null;
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.notice.set(null));
  }

  get title(): string {
    switch (this.mode) {
      case 'material':
        return 'Registrar material comprado';
      case 'purchase':
        return 'Compra adicional';
      case 'consumption':
        return 'Consumo de material';
      case 'expense':
        return 'Registrar gasto';
      case 'income':
        return 'Registrar entrada de dinero';
    }
  }

  get isMaterialMode(): boolean {
    return this.mode === 'material';
  }
  get isMoneyMode(): boolean {
    return this.mode === 'expense' || this.mode === 'income';
  }
  get isConsumptionMode(): boolean {
    return this.mode === 'consumption';
  }
  get needsMaterial(): boolean {
    return this.mode === 'purchase' || this.mode === 'consumption';
  }

  ngAfterViewInit(): void {
    this.previousFocus = this.returnFocusTo ?? (this.document.activeElement as HTMLElement | null);
    this.dialog.nativeElement.showModal();
    // Lock both possible document scroll roots, preserving their existing inline settings.
    for (const element of [this.document.documentElement, this.document.body]) {
      for (const property of ['overflow-x', 'overflow-y']) {
        const style = element.style;
        this.scrollStyles.push({
          style,
          property,
          value: style.getPropertyValue(property),
          priority: style.getPropertyPriority(property)
        });
        style.setProperty(property, 'hidden');
      }
    }
    this.dialog.nativeElement.querySelector<HTMLElement>('#inventory-form-title')?.focus({ preventScroll: true });
  }

  close(event?: Event): void {
    if (this.saving) {
      event?.preventDefault();
      return;
    }
    event?.preventDefault(); // Native Escape cancellation follows the same Angular teardown path.
    this.releaseModal();
    this.closed.emit();
  }

  handleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.close(event);
      return;
    }
    if (event.key !== 'Tab') return;
    const elements = Array.from(
      this.dialog.nativeElement.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
      )
    ).filter(element => element.tabIndex >= 0 && element.getClientRects().length > 0);
    const first = elements[0];
    const last = elements[elements.length - 1];
    const current = this.document.activeElement;
    if (!first) {
      event.preventDefault();
      return;
    }
    if (!elements.includes(current as HTMLElement) || (event.shiftKey ? current === first : current === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  ngOnDestroy(): void {
    this.releaseModal();
  }

  private releaseModal(): void {
    if (this.dialog?.nativeElement.open) this.dialog.nativeElement.close();
    for (const { style, property, value, priority } of this.scrollStyles.splice(0)) {
      if (value) style.setProperty(property, value, priority);
      else style.removeProperty(property);
    }
    if (this.previousFocus?.isConnected) this.previousFocus.focus({ preventScroll: true });
    this.previousFocus = null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Only rebuild the draft when the operation itself changes; saving/error inputs must not wipe it.
    if (!changes['mode'] && !changes['materials'] && !changes['initialMaterialId']) return;
    const controls = this.form.controls;
    const material = this.mode === 'material';
    const money = this.mode === 'expense' || this.mode === 'income';
    const purchase = this.mode === 'purchase';
    const consumption = this.mode === 'consumption';
    controls.name.setValidators(material ? notBlank : null);
    controls.unit.setValidators(material ? notBlank : null);
    controls.description.setValidators(material || money ? notBlank : null);
    controls.category.setValidators(material ? notBlank : null);
    controls.materialId.setValidators(purchase || consumption ? notBlank : null);
    controls.reason.setValidators(consumption ? notBlank : null);
    controls.quantity.setValidators(material || purchase || consumption ? finiteNumber() : null);
    controls.unitPrice.setValidators(material || purchase ? finiteNumber(true) : null);
    controls.amount.setValidators(money ? finiteNumber() : null);
    controls.purchasedOn.setValidators(consumption ? null : purchaseDate);
    // Nothing is stored until the parent confirms the API call; switching operation discards the draft.
    this.form.reset();
    if (this.initialMaterialId && (purchase || consumption)) {
      controls.materialId.setValue(this.initialMaterialId);
    }
    this.notice.set(null);
    this.form.updateValueAndValidity();
  }

  invalid(key: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[key];
    return control.invalid && (control.touched || control.dirty);
  }

  message(key: keyof typeof this.form.controls): string {
    const control = this.form.controls[key];
    if (control.hasError('required')) return 'Este campo es obligatorio.';
    if (key === 'purchasedOn') return 'Introduce una fecha válida.';
    if (key === 'amount') return 'Introduce un monto válido, mayor que cero.';
    if (key === 'unitPrice') return 'Introduce un precio válido, mayor o igual a cero.';
    return 'Introduce una cantidad válida, mayor que cero.';
  }

  submit(): void {
    this.form.markAllAsTouched();
    if (this.saving) return;
    if (this.form.invalid) {
      this.notice.set('Revisa los campos indicados.');
      return;
    }
    this.notice.set(null);
    this.save.emit(this.form.getRawValue() as InventoryOperationDraft);
  }
}
