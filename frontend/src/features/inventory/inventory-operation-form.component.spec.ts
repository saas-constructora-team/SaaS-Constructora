import { ComponentFixture, TestBed } from '@angular/core/testing';
import { InventoryOperationFormComponent } from './inventory-operation-form.component';
import { InventoryMaterial, InventoryOperation } from './inventory.model';

const material: InventoryMaterial = {
  id: 'material',
  projectId: 'project',
  name: 'Cemento',
  description: 'Uso estructural',
  category: 'Construcción',
  unit: 'kg',
  quantityAvailable: 12
};

describe('InventoryOperationFormComponent', () => {
  let fixture: ComponentFixture<InventoryOperationFormComponent>;
  async function mount(mode: InventoryOperation = 'material') {
    await TestBed.configureTestingModule({ imports: [InventoryOperationFormComponent] }).compileComponents();
    fixture = TestBed.createComponent(InventoryOperationFormComponent);
    fixture.componentRef.setInput('mode', mode);
    fixture.componentRef.setInput('materials', [material]);
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('shows required field feedback and refuses to emit an invalid draft', async () => {
    const c = await mount();
    spyOn(c.save, 'emit');
    c.submit();
    fixture.detectChanges();
    expect(c.form.invalid).toBeTrue();
    expect(c.notice()).toBe('Revisa los campos indicados.');
    expect(c.save.emit).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Este campo es obligatorio');
  });

  it('calculates the total and emits the draft on submit', async () => {
    const c = await mount();
    spyOn(c.save, 'emit');
    c.form.patchValue({
      name: 'Cemento',
      description: 'Uso estructural',
      category: 'Construcción',
      unit: 'kg',
      quantity: 2.5,
      unitPrice: 10,
      purchasedOn: '2026-11-30'
    });
    c.submit();
    fixture.detectChanges();
    expect(c.form.valid).toBeTrue();
    expect(c.total()).toBe(25);
    expect(c.save.emit).toHaveBeenCalledWith(
      jasmine.objectContaining({
        name: 'Cemento',
        quantity: 2.5,
        unitPrice: 10,
        purchasedOn: '2026-11-30'
      })
    );
    c.form.controls.quantity.setValue(-2);
    expect(c.total()).toBeNull();
  });

  it('validates additional purchases against an existing material', async () => {
    const c = await mount('purchase');
    c.form.patchValue({ materialId: material.id, quantity: 2, unitPrice: 0, purchasedOn: '2026-11-30' });
    expect(c.form.valid).toBeTrue();
    expect(c.total()).toBe(0);
    c.form.controls.materialId.setValue('unknown');
    expect(c.form.hasError('unavailableMaterial')).toBeTrue();
    c.form.controls.materialId.setValue('');
    expect(c.form.controls.materialId.hasError('required')).toBeTrue();
  });

  it('requires a description, amount and date for money operations', async () => {
    const c = await mount('expense');
    expect(c.form.invalid).toBeTrue();
    c.form.patchValue({ description: 'Mano de obra', amount: 120.5, purchasedOn: '2026-12-01' });
    expect(c.form.valid).toBeTrue();
    expect(c.moneyAmount()).toBe(120.5);
    expect(fixture.nativeElement.textContent).toContain('Disminuye el presupuesto disponible');
    c.form.controls.amount.setValue(null);
    expect(c.form.controls.amount.hasError('required')).toBeTrue();
    c.form.controls.amount.setValue(-1);
    expect(c.form.controls.amount.hasError('numericValue')).toBeTrue();
  });

  it('rejects consumption beyond available stock and requires a reason', async () => {
    const c = await mount('consumption');
    c.form.patchValue({ materialId: material.id, quantity: 13, reason: 'Fundición' });
    c.submit();
    fixture.detectChanges();
    expect(c.form.hasError('insufficientStock')).toBeTrue();
    expect(c.total()).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('La cantidad supera las existencias');
    expect(fixture.nativeElement.textContent).toContain('Existencias disponibles:');
    c.form.controls.quantity.setValue(12);
    expect(c.form.valid).toBeTrue();
    expect(c.form.controls.unitPrice.validator).toBeNull();
    c.form.controls.reason.setValue(' ');
    expect(c.form.invalid).toBeTrue();
  });

  it('keeps selection unavailable without inventing materials', async () => {
    const c = await mount('consumption');
    fixture.componentRef.setInput('materials', []);
    fixture.detectChanges();
    expect((fixture.nativeElement.querySelector('select') as HTMLSelectElement).disabled).toBeTrue();
    expect(c.form.invalid).toBeTrue();
    expect(fixture.nativeElement.textContent).toContain('No hay materiales disponibles');
  });

  it('discards a draft when switching operations and rejects overflowing totals', async () => {
    const c = await mount();
    c.form.patchValue({ name: 'Borrador', quantity: 1e308, unitPrice: 2 });
    expect(c.form.hasError('totalOverflow')).toBeTrue();
    expect(c.total()).toBeNull();
    fixture.componentRef.setInput('mode', 'consumption');
    fixture.detectChanges();
    expect(c.form.controls.name.value).toBeNull();
    expect(c.notice()).toBeNull();
    expect(c.form.controls.reason.hasError('required')).toBeTrue();
  });
  it('opens a native modal with its title focused and traps Tab in both directions', async () => {
    await mount();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const title = dialog.querySelector('h2')!;
    expect(dialog.open).toBeTrue();
    expect(dialog.matches(':modal')).toBeTrue();
    expect(dialog.getAttribute('aria-labelledby')).toBe(title.id);
    expect(document.activeElement).toBe(title);
    const controls = Array.from(
      dialog.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'
      )
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    last.focus();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);
    first.focus();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(last);
    title.focus();
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(first);
  });

  it('closes on Escape and native cancellation without submitting the form', async () => {
    const c = await mount();
    spyOn(c.closed, 'emit');
    spyOn(c.save, 'emit');
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    dialog.dispatchEvent(event);
    expect(dialog.open).toBeFalse();
    expect(event.defaultPrevented).toBeTrue();
    expect(c.closed.emit).toHaveBeenCalledTimes(1);
    expect(c.save.emit).not.toHaveBeenCalled();
  });

  it('handles the native dialog cancel event', async () => {
    const c = await mount();
    spyOn(c.closed, 'emit');
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    const event = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(event);
    expect(dialog.open).toBeFalse();
    expect(event.defaultPrevented).toBeTrue();
    expect(c.closed.emit).toHaveBeenCalledTimes(1);
  });

  it('locks background scrolling and restores prior settings even on destruction', async () => {
    const root = document.documentElement;
    const body = document.body;
    const rootStyles = root.style.cssText;
    const bodyStyles = body.style.cssText;
    try {
      root.style.setProperty('overflow-y', 'scroll', 'important');
      body.style.overflowY = 'auto';
      await mount();
      expect(root.style.overflowY).toBe('hidden');
      expect(body.style.overflowY).toBe('hidden');
      const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
      expect(getComputedStyle(dialog).overflowY).toBe('auto');
      fixture.destroy();
      expect(root.style.overflowY).toBe('scroll');
      expect(root.style.getPropertyPriority('overflow-y')).toBe('important');
      expect(body.style.overflowY).toBe('auto');
    } finally {
      root.style.cssText = rootStyles;
      body.style.cssText = bodyStyles;
    }
  });
});
