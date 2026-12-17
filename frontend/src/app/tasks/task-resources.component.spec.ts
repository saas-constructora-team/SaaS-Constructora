import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { LoginResponse } from '../auth/auth.model';
import { PermissionService } from '../core/permission.service';
import { InventoryService } from '../inventory/inventory.service';
import { ConsumptionResultResponse } from '../inventory/inventory.model';
import { Task } from './task.model';
import { TaskService } from './task.service';
import { TaskResourcesComponent } from './task-resources.component';
import { TaskAttachment } from './task-attachment.model';

const task: Task = {
  id: 'task',
  projectId: 'project',
  title: 'Obra',
  description: null,
  status: { id: 'status', name: 'Abierta', color: '', order: 1, isDefault: true, isSystem: false },
  area: null,
  assignee: null,
  validator: null,
  fechaFinPrevista: null,
  areaDetails: null,
  createdBy: 'user',
  createdAt: '',
  stageId: 'stage'
};
const attachment: TaskAttachment = {
  id: 'attachment',
  taskId: 'task',
  originalName: 'plano.pdf',
  contentType: 'application/pdf',
  sizeBytes: 5,
  sha256: 'test-digest',
  uploadedBy: 'user',
  createdAt: '2026-12-08T12:00:00'
};

describe('Task resources', () => {
  let tasks: jasmine.SpyObj<TaskService>;
  let inventory: jasmine.SpyObj<InventoryService>;
  let session: ReturnType<typeof signal<LoginResponse | null>>;
  let fixture: ComponentFixture<TaskResourcesComponent>;
  beforeEach(() => {
    session = signal<LoginResponse | null>({
      accessToken: 'test',
      tokenType: 'Bearer',
      expiresInSeconds: 3600,
      user: { id: 'user', tenantId: 'tenant', fullName: 'Admin', email: 'user@example.com', role: 'ADMIN' }
    });
    tasks = jasmine.createSpyObj('TaskService', ['listAttachments', 'uploadAttachment', 'downloadAttachment']);
    tasks.listAttachments.and.returnValue(of([]));
    tasks.uploadAttachment.and.returnValue(of(attachment));
    inventory = jasmine.createSpyObj('InventoryService', ['listMaterials', 'consumeForTask']);
    inventory.listMaterials.and.returnValue(
      of({
        materials: [
          {
            id: 'material',
            projectId: 'project',
            name: 'Cemento',
            description: '',
            category: '',
            unit: 'kg',
            quantityAvailable: 5
          }
        ],
        totalPages: 1
      })
    );
    inventory.consumeForTask.and.returnValue(of({} as ConsumptionResultResponse));
    TestBed.configureTestingModule({
      imports: [TaskResourcesComponent],
      providers: [
        { provide: AuthService, useValue: { session } },
        { provide: TaskService, useValue: tasks },
        { provide: InventoryService, useValue: inventory }
      ]
    });
  });
  function mount(files: File[] = []) {
    fixture = TestBed.createComponent(TaskResourcesComponent);
    fixture.componentRef.setInput('task', task);
    fixture.componentRef.setInput('initialFiles', files);
    fixture.componentRef.setInput('createdNow', files.length > 0);
    fixture.detectChanges();
    return fixture.componentInstance;
  }
  function fill(c: TaskResourcesComponent) {
    c.consumption.setValue({ materialId: 'material', quantity: 2, reason: 'Uso en obra', confirmed: true });
  }

  it('uploads each file separately after creation and retries only the failed file', () => {
    const a = new File(['a'], 'a.pdf');
    const b = new File(['b'], 'b.pdf');
    tasks.uploadAttachment.and.callFake((_p, _t, file) =>
      file === a ? of(attachment) : throwError(() => ({ status: 400 }))
    );
    const c = mount([a, b]);
    expect(tasks.uploadAttachment).toHaveBeenCalledWith('project', 'task', a);
    expect(c.uploads().map(row => row.status)).toEqual(['done', 'failed']);
    expect(c.attachments()).toEqual([attachment]);
    tasks.uploadAttachment.and.returnValue(of({ ...attachment, id: 'second' }));
    c.retryUpload(c.uploads()[1]);
    expect(tasks.uploadAttachment.calls.count()).toBe(3);
    expect(tasks.uploadAttachment.calls.mostRecent().args[2]).toBe(b);
    expect(c.uploads().every(row => row.status === 'done')).toBeTrue();
  });
  it('blocks duplicate upload retries while a request is pending', () => {
    const pending = new Subject<TaskAttachment>();
    tasks.uploadAttachment.and.returnValue(pending);
    const c = mount([new File(['a'], 'a')]);
    c.retryUpload(c.uploads()[0]);
    expect(tasks.uploadAttachment).toHaveBeenCalledTimes(1);
    pending.next(attachment);
    pending.complete();
    expect(c.uploading()).toBeFalse();
  });
  it('validates confirmation, local stock and backend quantity constraints', () => {
    const c = mount();
    fill(c);
    c.consumption.controls.confirmed.setValue(false);
    c.consume();
    expect(inventory.consumeForTask).not.toHaveBeenCalled();
    c.consumption.controls.confirmed.setValue(true);
    c.consumption.controls.quantity.setValue(6);
    c.consume();
    expect(c.consumptionError()).toContain('supera');
    expect(inventory.consumeForTask).not.toHaveBeenCalled();
    c.consumption.controls.quantity.setValue(0.00001);
    c.consume();
    expect(inventory.consumeForTask).not.toHaveBeenCalled();
  });
  it('consumes explicitly with task ID and refreshes authoritative stock without subtracting locally', () => {
    const c = mount();
    fill(c);
    c.consume();
    expect(inventory.consumeForTask).toHaveBeenCalledOnceWith(
      'project',
      'task',
      'material',
      jasmine.objectContaining({
        taskId: 'task',
        stageId: 'stage',
        quantity: 2,
        reason: 'Uso en obra',
        idempotencyKey: jasmine.any(String)
      })
    );
    expect(inventory.listMaterials).toHaveBeenCalledTimes(2);
    expect(c.materials()[0].quantityAvailable).toBe(5);
    expect(c.consumptionSuccess()).toContain('registrado');
  });
  it('preserves idempotency on a lost response and blocks simultaneous consumption', () => {
    const pending = new Subject<ConsumptionResultResponse>();
    inventory.consumeForTask.and.returnValue(pending);
    const c = mount();
    fill(c);
    c.consume();
    c.consume();
    expect(inventory.consumeForTask).toHaveBeenCalledTimes(1);
    const firstKey = inventory.consumeForTask.calls.mostRecent().args[3].idempotencyKey;
    pending.error({ status: 0 });
    expect(c.uncertainConsumption()).toBeTrue();
    inventory.consumeForTask.and.returnValue(of({} as ConsumptionResultResponse));
    c.consume();
    expect(inventory.consumeForTask.calls.mostRecent().args[3].idempotencyKey).toBe(firstKey);
  });
  it('handles insufficient stock safely and keeps the session on a 403', () => {
    const c = mount();
    fill(c);
    inventory.consumeForTask.and.returnValue(
      throwError(() => ({ status: 409, error: { code: 'INSUFFICIENT_STOCK', message: 'PRIVATE' } }))
    );
    c.consume();
    expect(c.consumptionError()).toContain('existencias');
    expect(c.consumptionError()).not.toContain('PRIVATE');
    inventory.consumeForTask.and.returnValue(throwError(() => ({ status: 403 })));
    c.consume();
    expect(c.canConsume()).toBeFalse();
    expect(session()).not.toBeNull();
  });
  it('downloads through the authenticated API and releases the temporary blob URL', fakeAsync(() => {
    tasks.listAttachments.and.returnValue(of([attachment]));
    tasks.downloadAttachment.and.returnValue(of(new Blob(['file'])));
    const create = spyOn(URL, 'createObjectURL').and.returnValue('blob:test-file');
    const revoke = spyOn(URL, 'revokeObjectURL');
    const click = spyOn(HTMLAnchorElement.prototype, 'click');
    const c = mount();
    c.download(attachment);
    expect(tasks.downloadAttachment).toHaveBeenCalledOnceWith('project', 'task', 'attachment');
    expect(create).toHaveBeenCalled();
    expect(click).toHaveBeenCalledTimes(1);
    tick();
    expect(revoke).toHaveBeenCalledOnceWith('blob:test-file');
  }));
  it('retains selected files if permission was revoked between creation and upload', () => {
    const permissions = TestBed.inject(PermissionService);
    permissions.receivePersonnelPermissions(
      { tenantId: 'tenant', accessToken: 'test' },
      {
        id: 'user',
        email: 'user@example.com',
        fullName: 'User',
        role: 'ADMIN',
        active: false,
        canCreatePersonnel: false,
        canManageSiteLog: false
      }
    );
    const c = mount([new File(['data'], 'plan.pdf')]);
    expect(tasks.uploadAttachment).not.toHaveBeenCalled();
    expect(c.uploads()[0].status).toBe('failed');
    expect(c.uploads()[0].file.name).toBe('plan.pdf');
  });
  it('does not consider unknown delegated capabilities granted', () => {
    session.update(value => ({ ...value!, user: { ...value!.user, role: 'MEMBER' } }));
    const c = mount();
    fill(c);
    c.consume();
    expect(c.canConsume()).toBeFalse();
    expect(c.canUpload()).toBeFalse();
    expect(inventory.listMaterials).not.toHaveBeenCalled();
    expect(inventory.consumeForTask).not.toHaveBeenCalled();
  });
  it('uses actual delegated flags when supplied by an authorized directory response', () => {
    session.update(value => ({ ...value!, user: { ...value!.user, role: 'MEMBER' } }));
    const permissions = TestBed.inject(PermissionService);
    permissions.receivePersonnelPermissions(
      { tenantId: 'tenant', accessToken: 'test' },
      {
        id: 'user',
        email: 'user@example.com',
        fullName: 'Member',
        role: 'MEMBER',
        active: true,
        canCreatePersonnel: false,
        canManageSiteLog: false,
        canCreateTasks: true,
        canViewInventory: true,
        canRegisterInventoryConsumption: true
      }
    );
    const c = mount();
    expect(c.canUpload()).toBeTrue();
    expect(c.canConsume()).toBeTrue();
    session.set(null);
    fixture.detectChanges();
    expect(c.canConsume()).toBeFalse();
  });
});

describe('Task attachment HTTP contracts', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());
  it('posts multipart file without changing task creation JSON and downloads a blob', () => {
    const service = TestBed.inject(TaskService);
    const http = TestBed.inject(HttpTestingController);
    const file = new File(['data'], 'plan.pdf');
    service.uploadAttachment('p', 't', file).subscribe();
    const upload = http.expectOne('/api/projects/p/tasks/t/attachments');
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body.get('file')).toBe(file);
    expect(upload.request.headers.has('Content-Type')).toBeFalse();
    upload.flush(attachment);
    service.listAttachments('p', 't').subscribe();
    http.expectOne('/api/projects/p/tasks/t/attachments').flush([attachment]);
    service.downloadAttachment('p', 't', 'a').subscribe();
    const download = http.expectOne('/api/projects/p/tasks/t/attachments/a/download');
    expect(download.request.responseType).toBe('blob');
    download.flush(new Blob(['file']));
  });
  it('uses the real task-consumption route and sends the idempotency key in the body', () => {
    TestBed.inject(InventoryService)
      .consumeForTask('p', 't', 'm', { quantity: 2, reason: 'Uso', taskId: 't', idempotencyKey: 'key' })
      .subscribe();
    const call = TestBed.inject(HttpTestingController).expectOne('/api/projects/p/tasks/t/materials/m/consumptions');
    expect(call.request.method).toBe('POST');
    expect(call.request.body.idempotencyKey).toBe('key');
    call.flush({});
  });
});
