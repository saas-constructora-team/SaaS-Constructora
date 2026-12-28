import { TestBed } from '@angular/core/testing';
import { FeedbackAlertComponent } from './feedback-alert.component';

describe('FeedbackAlertComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [FeedbackAlertComponent] }));

  it('renders an error alert with title, message and retry action', () => {
    const retry = jasmine.createSpy('retry');
    const fixture = TestBed.createComponent(FeedbackAlertComponent);
    fixture.componentRef.setInput('tone', 'error');
    fixture.componentRef.setInput('title', 'Error de carga');
    fixture.componentRef.setInput('message', 'No se pudo conectar.');
    fixture.componentRef.setInput('retryLabel', 'Reintentar');
    fixture.componentInstance.retry.subscribe(retry);
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert.classList).toContain('feedback-alert--error');
    expect(alert.textContent).toContain('Error de carga');
    expect(alert.textContent).toContain('No se pudo conectar.');
    (alert.querySelector('button') as HTMLButtonElement).click();
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('uses status role and icon for success alerts', () => {
    const fixture = TestBed.createComponent(FeedbackAlertComponent);
    fixture.componentRef.setInput('tone', 'success');
    fixture.componentRef.setInput('message', 'Cambios guardados.');
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.classList).toContain('feedback-alert--success');
    expect(status.querySelector('.feedback-alert-icon svg')).toBeTruthy();
  });
});
