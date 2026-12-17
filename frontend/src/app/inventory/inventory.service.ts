import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import {
  AddConsumptionRequest,
  ConsumptionResultResponse,
  AddPurchaseRequest,
  CreateExpenseRequest,
  CreateIncomeRequest,
  CreateMaterialRequest,
  InventoryExpense,
  InventoryIncome,
  InventoryMaterial,
  InventoryMovement,
  InventorySnapshot,
  InventorySummary,
  ProjectBudget,
  UpdateBudgetRequest
} from './inventory.model';

interface PageResponse<T> {
  content: T[];
}

interface MaterialDto {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  category: string | null;
  unit: string;
  availableQuantity: number;
}

interface MovementDto {
  id: string;
  materialId: string;
  type: string;
  quantity: number;
  unitPrice: number | null;
  total: number | null;
  occurredAt: string;
}

interface ExpenseDto {
  id: string;
  projectId: string;
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
}

interface IncomeDto {
  id: string;
  projectId: string;
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
}

interface SummaryDto {
  approvedBudget: number | null;
  purchaseExpenses: number | null;
  otherExpenses: number | null;
  totalExpenses: number | null;
  totalIncome: number | null;
  availableBudget: number | null;
  currency: string | null;
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = '/api/projects';

  listMaterials(
    projectId: string,
    page = 0,
    size = 100
  ): Observable<{ materials: InventoryMaterial[]; totalPages: number }> {
    return this.http
      .get<PageResponse<MaterialDto> & { totalPages: number }>(`${this.apiUrl}/${projectId}/inventory/materials`, {
        params: new HttpParams().set('page', page).set('size', size)
      })
      .pipe(map(result => ({ materials: result.content.map(toMaterial), totalPages: result.totalPages })));
  }

  consumeForTask(
    projectId: string,
    taskId: string,
    materialId: string,
    request: AddConsumptionRequest
  ): Observable<ConsumptionResultResponse> {
    return this.http.post<ConsumptionResultResponse>(
      `${this.apiUrl}/${projectId}/tasks/${taskId}/materials/${materialId}/consumptions`,
      request
    );
  }

  load(projectId: string): Observable<InventorySnapshot> {
    const base = `${this.apiUrl}/${projectId}/inventory`;
    const params = new HttpParams().set('page', '0').set('size', '100');
    return forkJoin({
      summary: this.http.get<SummaryDto>(`${base}/summary`).pipe(catchError(() => of(null))),
      materials: this.http
        .get<PageResponse<MaterialDto>>(`${base}/materials`, { params })
        .pipe(map(page => page.content ?? [])),
      movements: this.http
        .get<PageResponse<MovementDto>>(`${base}/movements`, { params })
        .pipe(map(page => page.content ?? [])),
      expenses: this.http
        .get<PageResponse<ExpenseDto>>(`${base}/expenses`, { params })
        .pipe(map(page => page.content ?? [])),
      incomes: this.http
        .get<PageResponse<IncomeDto>>(`${base}/incomes`, { params })
        .pipe(map(page => page.content ?? []))
    }).pipe(
      map(result => {
        const materials = result.materials.map(toMaterial);
        const movements = [
          ...toMovements(result.movements, materials),
          ...result.incomes.map(toIncomeMovement),
          ...result.expenses.map(toExpenseMovement)
        ].sort((a, b) => Date.parse(b.occurredOn) - Date.parse(a.occurredOn));
        return {
          availability: 'available' as const,
          materials,
          movements,
          expenses: result.expenses.map(toExpense),
          incomes: result.incomes.map(toIncome),
          summary: result.summary ? toSummary(result.summary) : null
        };
      })
    );
  }

  createMaterial(projectId: string, request: CreateMaterialRequest): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${projectId}/inventory/materials`, request);
  }

  addPurchase(projectId: string, materialId: string, request: AddPurchaseRequest): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${projectId}/inventory/materials/${materialId}/purchases`, request);
  }

  addConsumption(projectId: string, materialId: string, request: AddConsumptionRequest): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${projectId}/inventory/materials/${materialId}/consumptions`, request);
  }

  createExpense(projectId: string, request: CreateExpenseRequest): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${projectId}/inventory/expenses`, request);
  }

  createIncome(projectId: string, request: CreateIncomeRequest): Observable<unknown> {
    return this.http.post(`${this.apiUrl}/${projectId}/inventory/incomes`, request);
  }

  updateBudget(projectId: string, request: UpdateBudgetRequest): Observable<ProjectBudget> {
    return this.http.put<ProjectBudget>(`${this.apiUrl}/${projectId}/budget`, request);
  }
}

function toMaterial(dto: MaterialDto): InventoryMaterial {
  return {
    id: dto.id,
    projectId: dto.projectId,
    name: dto.name,
    description: dto.description ?? '',
    category: dto.category ?? '',
    unit: dto.unit,
    quantityAvailable: dto.availableQuantity
  };
}

function toMovementType(type: string): InventoryMovement['type'] {
  switch (type) {
    case 'PURCHASE':
      return 'purchase';
    case 'CONSUMPTION':
      return 'consumption';
    case 'PURCHASE_REVERSAL':
      return 'purchase_reversal';
    case 'INCOME':
      return 'income';
    case 'EXPENSE':
      return 'expense';
    default:
      return 'adjustment';
  }
}

function toIncomeMovement(dto: IncomeDto): InventoryMovement {
  return {
    id: dto.id,
    materialId: null,
    materialName: dto.description,
    type: 'income',
    quantity: null,
    unit: '',
    totalCost: dto.amount,
    occurredOn: dto.date
  };
}

function toExpenseMovement(dto: ExpenseDto): InventoryMovement {
  return {
    id: dto.id,
    materialId: null,
    materialName: dto.description,
    type: 'expense',
    quantity: null,
    unit: '',
    totalCost: dto.amount,
    occurredOn: dto.date
  };
}

function toMovements(rows: MovementDto[], materials: InventoryMaterial[]): InventoryMovement[] {
  const byId = new Map(materials.map(material => [material.id, material]));
  return rows.map(row => {
    const material = byId.get(row.materialId);
    return {
      id: row.id,
      materialId: row.materialId,
      materialName: material?.name ?? 'Material',
      type: toMovementType(row.type),
      quantity: row.quantity,
      unit: material?.unit ?? '',
      totalCost: row.total,
      occurredOn: row.occurredAt
    };
  });
}

function toExpense(dto: ExpenseDto): InventoryExpense {
  return {
    id: dto.id,
    projectId: dto.projectId,
    description: dto.description,
    amount: dto.amount,
    date: dto.date,
    category: dto.category,
    notes: dto.notes
  };
}

function toIncome(dto: IncomeDto): InventoryIncome {
  return {
    id: dto.id,
    projectId: dto.projectId,
    description: dto.description,
    amount: dto.amount,
    date: dto.date,
    category: dto.category,
    notes: dto.notes
  };
}

function toSummary(dto: SummaryDto): InventorySummary {
  return {
    approvedBudget: dto.approvedBudget,
    purchaseExpenses: dto.purchaseExpenses,
    otherExpenses: dto.otherExpenses,
    totalExpenses: dto.totalExpenses,
    totalIncome: dto.totalIncome,
    availableBudget: dto.availableBudget,
    currency: dto.currency
  };
}

/** Translates inventory API errors into a message for the user. */
export function inventoryErrorMessage(error: HttpErrorResponse): string {
  const body = error.error as { message?: string } | null;
  if (error.status === 0) return 'No se pudo conectar con el servidor. Verifica que esté en ejecución.';
  if (error.status === 401) return 'Tu sesión expiró. Vuelve a iniciar sesión.';
  if (error.status === 403) return 'No tienes permiso para registrar esta operación.';
  if (error.status === 404) return body?.message ?? 'No se encontró el proyecto o el material.';
  if (error.status === 409) return body?.message ?? 'La operación entra en conflicto con el estado actual.';
  if (error.status === 400) return body?.message ?? 'Los datos de la operación no son válidos.';
  if (error.status >= 500) return 'Ocurrió un error inesperado. Inténtalo de nuevo.';
  return 'No se pudo registrar la operación.';
}
