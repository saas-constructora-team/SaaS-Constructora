/** Frontend view models only. These are NOT confirmed backend DTOs. */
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

export interface InventoryMovement {
  id: string;
  materialId: string;
  materialName: string;
  type: 'purchase' | 'consumption';
  quantity: number;
  unit: string;
  totalCost: number | null;
  occurredOn: string;
}

/** Financial amounts must eventually come from the server, never Project.budget estimates. */
export interface InventorySummary {
  approvedBudget: number | null;
  purchaseExpenses: number | null;
  availableBudget: number | null;
  currency: string | null;
}

export type InventorySnapshot =
  | { availability: 'unavailable' }
  | { availability: 'available'; materials: InventoryMaterial[]; movements: InventoryMovement[]; summary: InventorySummary | null };

export type InventoryOperation = 'material' | 'purchase' | 'consumption';
