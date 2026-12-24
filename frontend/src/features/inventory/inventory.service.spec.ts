import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { InventoryService } from './inventory.service';

const projectId = 'b13fa5fa-5d7a-4df7-84ca-a3c40248eb0c';
const base = `/api/projects/${projectId}/inventory`;

describe('InventoryService', () => {
  let service: InventoryService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InventoryService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads summary, materials, movements, expenses and incomes from the API', () => {
    let snapshot: unknown;
    service.load(projectId).subscribe(result => (snapshot = result));

    http.expectOne(`${base}/summary`).flush({
      approvedBudget: 1000,
      purchaseExpenses: 200,
      otherExpenses: 50,
      totalExpenses: 250,
      totalIncome: 100,
      availableBudget: 850,
      currency: 'COP'
    });
    http
      .expectOne(request => request.url === `${base}/materials`)
      .flush({
        content: [
          {
            id: 'm1',
            projectId,
            name: 'Cemento',
            description: null,
            category: 'Obra',
            unit: 'kg',
            availableQuantity: 10
          }
        ]
      });
    http
      .expectOne(request => request.url === `${base}/movements`)
      .flush({
        content: [
          {
            id: 'mov1',
            materialId: 'm1',
            type: 'PURCHASE',
            quantity: 10,
            unitPrice: 20,
            total: 200,
            occurredAt: '2026-01-01T00:00:00Z'
          }
        ]
      });
    http
      .expectOne(request => request.url === `${base}/expenses`)
      .flush({
        content: [
          {
            id: 'e1',
            projectId,
            description: 'Mano de obra',
            amount: 50,
            date: '2026-01-02',
            category: null,
            notes: null
          }
        ]
      });
    http
      .expectOne(request => request.url === `${base}/incomes`)
      .flush({
        content: [
          { id: 'i1', projectId, description: 'Aporte', amount: 100, date: '2026-01-03', category: null, notes: null }
        ]
      });

    expect(snapshot).toEqual({
      availability: 'available',
      materials: [
        { id: 'm1', projectId, name: 'Cemento', description: '', category: 'Obra', unit: 'kg', quantityAvailable: 10 }
      ],
      movements: [
        {
          id: 'i1',
          materialId: null,
          materialName: 'Aporte',
          type: 'income',
          quantity: null,
          unit: '',
          totalCost: 100,
          occurredOn: '2026-01-03'
        },
        {
          id: 'e1',
          materialId: null,
          materialName: 'Mano de obra',
          type: 'expense',
          quantity: null,
          unit: '',
          totalCost: 50,
          occurredOn: '2026-01-02'
        },
        {
          id: 'mov1',
          materialId: 'm1',
          materialName: 'Cemento',
          type: 'purchase',
          quantity: 10,
          unit: 'kg',
          totalCost: 200,
          occurredOn: '2026-01-01T00:00:00Z'
        }
      ],
      expenses: [
        {
          id: 'e1',
          projectId,
          description: 'Mano de obra',
          amount: 50,
          date: '2026-01-02',
          category: null,
          notes: null
        }
      ],
      incomes: [
        { id: 'i1', projectId, description: 'Aporte', amount: 100, date: '2026-01-03', category: null, notes: null }
      ],
      summary: {
        approvedBudget: 1000,
        purchaseExpenses: 200,
        otherExpenses: 50,
        totalExpenses: 250,
        totalIncome: 100,
        availableBudget: 850,
        currency: 'COP'
      }
    });
  });

  it('still reports available when the optional summary cannot be loaded', () => {
    let snapshot: { availability: string; summary: unknown } | undefined;
    service.load(projectId).subscribe(result => (snapshot = result as typeof snapshot));
    http.expectOne(`${base}/summary`).flush({}, { status: 500, statusText: 'Server Error' });
    http.expectOne(request => request.url === `${base}/materials`).flush({ content: [] });
    http.expectOne(request => request.url === `${base}/movements`).flush({ content: [] });
    http.expectOne(request => request.url === `${base}/expenses`).flush({ content: [] });
    http.expectOne(request => request.url === `${base}/incomes`).flush({ content: [] });
    expect(snapshot!.availability).toBe('available');
    expect(snapshot!.summary).toBeNull();
  });

  it('posts expenses and incomes to their endpoints', () => {
    service
      .createExpense(projectId, {
        description: 'Servicio',
        amount: 50,
        date: '2026-01-02',
        category: null,
        notes: null,
        idempotencyKey: 'k1'
      })
      .subscribe();
    const expense = http.expectOne(`${base}/expenses`);
    expect(expense.request.method).toBe('POST');
    expect(expense.request.body.description).toBe('Servicio');
    expense.flush({});

    service
      .createIncome(projectId, {
        description: 'Aporte',
        amount: 100,
        date: '2026-01-03',
        category: null,
        notes: null,
        idempotencyKey: 'k2'
      })
      .subscribe();
    const income = http.expectOne(`${base}/incomes`);
    expect(income.request.method).toBe('POST');
    expect(income.request.body.amount).toBe(100);
    income.flush({});
  });

  it('updates the project budget from the inventory section', () => {
    let budget: unknown;
    service.updateBudget(projectId, { approvedBudget: 2500, currency: 'COP' }).subscribe(result => (budget = result));
    const request = http.expectOne(`/api/projects/${projectId}/budget`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ approvedBudget: 2500, currency: 'COP' });
    request.flush({ approvedBudget: 2500, currency: 'COP' });
    expect(budget).toEqual({ approvedBudget: 2500, currency: 'COP' });
  });
});
