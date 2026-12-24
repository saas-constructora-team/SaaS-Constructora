/** Frontend view models and request contracts for the inventory module. */

export interface InventoryMaterial {
  id: string;
  projectId: string;
  name: string;
  description: string;
  category: string;
  unit: string;
  quantityAvailable: number;
}

export interface InventoryPurchase {
  id: string;
  projectId: string;
  materialId: string;
  quantity: number;
  unitPrice: number;
  totalCost: number;
  purchasedOn: string;
  notes: string | null;
}

export interface InventoryConsumption {
  id: string;
  projectId: string;
  materialId: string;
  quantity: number;
  reason: string;
  occurredOn: string;
}

export type InventoryMovementType =
  'purchase' | 'consumption' | 'purchase_reversal' | 'adjustment' | 'income' | 'expense';

export interface InventoryMovement {
  id: string;
  materialId: string | null;
  materialName: string;
  type: InventoryMovementType;
  quantity: number | null;
  unit: string;
  totalCost: number | null;
  occurredOn: string;
}

/** Gasto del proyecto no asociado a un material (mano de obra, servicios, etc.). */
export interface InventoryExpense {
  id: string;
  projectId: string;
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
}

/** Entrada de dinero del proyecto. */
export interface InventoryIncome {
  id: string;
  projectId: string;
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
}

/** Financial amounts must eventually come from the server, never Project.budget estimates. */
export interface InventorySummary {
  approvedBudget: number | null;
  purchaseExpenses: number | null;
  otherExpenses: number | null;
  totalExpenses: number | null;
  totalIncome: number | null;
  availableBudget: number | null;
  currency: string | null;
}

export type InventorySnapshot =
  | { availability: 'unavailable' }
  | {
      availability: 'available';
      materials: InventoryMaterial[];
      movements: InventoryMovement[];
      expenses: InventoryExpense[];
      incomes: InventoryIncome[];
      summary: InventorySummary | null;
    };

export type InventoryOperation = 'material' | 'purchase' | 'consumption' | 'expense' | 'income';

/** Raw values emitted by the operation form; the parent maps them to the API contract. */
export interface InventoryOperationDraft {
  name: string | null;
  description: string | null;
  category: string | null;
  unit: string | null;
  materialId: string | null;
  quantity: number | null;
  unitPrice: number | null;
  purchasedOn: string | null;
  reason: string | null;
  notes: string | null;
  amount: number | null;
}

export interface CreateMaterialRequest {
  name: string;
  description: string | null;
  category: string | null;
  unit: string;
  quantity: number;
  unitPrice: number;
  purchaseDate: string;
  notes: string | null;
  idempotencyKey: string;
}

export interface AddPurchaseRequest {
  quantity: number;
  unitPrice: number;
  purchaseDate: string;
  notes: string | null;
  idempotencyKey: string;
}

export interface AddConsumptionRequest {
  quantity: number;
  reason: string;
  stageId?: string | null;
  taskId?: string | null;
  idempotencyKey: string;
}

/** Exact result of inventory consumption, including a task-linked consumption. */
export interface ConsumptionResultResponse {
  material: {
    id: string;
    projectId: string;
    name: string;
    description: string | null;
    category: string | null;
    unit: string;
    availableQuantity: number;
    createdAt: string;
    updatedAt: string;
  };
  consumption: {
    id: string;
    materialId: string;
    quantity: number;
    reason: string;
    stageId: string | null;
    taskId: string | null;
    createdBy: string;
    createdAt: string;
  };
  budget: {
    approvedBudget: number | null;
    inventoryExpenses: number;
    availableBudget: number | null;
    currency: string;
  };
}

export interface CreateExpenseRequest {
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
  idempotencyKey: string;
}

export interface CreateIncomeRequest {
  description: string;
  amount: number;
  date: string;
  category: string | null;
  notes: string | null;
  idempotencyKey: string;
}

/** Presupuesto aprobado del proyecto, editable desde el inventario. */
export interface UpdateBudgetRequest {
  approvedBudget: number;
  currency: string | null;
}

export interface ProjectBudget {
  approvedBudget: number | null;
  currency: string | null;
}
