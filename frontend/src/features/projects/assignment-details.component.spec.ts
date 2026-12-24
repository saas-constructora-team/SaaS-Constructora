import { TestBed } from '@angular/core/testing';
import { AssignmentDetailsComponent } from './assignment-details.component';

describe('AssignmentDetailsComponent privacy and contract', () => {
  it('displays only authorized assignment fields and closes accessibly', () => {
    const fixture = TestBed.createComponent(AssignmentDetailsComponent);
    fixture.componentRef.setInput('assignment', {
      id: 'assignment',
      projectId: 'project',
      userId: 'user',
      userFullName: 'Ana',
      userEmail: 'ana@example.com',
      userRole: 'ADMIN',
      projectRole: 'LEAD',
      assignedAt: '2026-12-08T12:00:00',
      internalDiagnostic: 'PRIVATE'
    });
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.open).toBeTrue();
    const text = dialog.textContent!;
    for (const value of ['Ana', 'ana@example.com', 'ADMIN', 'LEAD', 'Fecha de asignación'])
      expect(text).toContain(value);
    expect(text).not.toContain('PRIVATE');
    spyOn(fixture.componentInstance.closed, 'emit');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    expect(dialog.open).toBeFalse();
    expect(fixture.componentInstance.closed.emit).toHaveBeenCalledTimes(1);
  });
});
