export const TIERS = ["Key", "Standard", "Small"] as const;
export type Tier = (typeof TIERS)[number];

export const POLICIES = ["fcfs", "key", "proportional", "margin"] as const;
export type Policy = (typeof POLICIES)[number];

/** Money is whole rupiah, quantity is whole cartons. */
export interface Product {
  id: string;
  name: string;
  listPrice: number;
  unitCost: number;
}

export interface Customer {
  id: string;
  name: string;
  tier: Tier;
}

export interface Bin {
  aisle: number;
  bay: number;
}

export interface Batch extends Bin {
  id: string;
  productId: string;
  /** 0 or lower means opening stock. */
  receiptDay: number;
  quantity: number;
}

export interface OrderLine {
  lineNo: number;
  productId: string;
  quantity: number;
}

export interface Order {
  id: string;
  sequence: number;
  customerId: string;
  orderDay: number;
  requestedDay: number;
  lines: OrderLine[];
}

export interface Scenario {
  products: Product[];
  customers: Customer[];
  batches: Batch[];
  orders: Order[];
  /** Cartons the warehouse can pick per day. */
  capacityPerDay: number;
  days: number;
}

/** An order line with its price fixed and everything the policies rank by. */
export interface PricedLine extends OrderLine {
  orderId: string;
  sequence: number;
  customerId: string;
  tier: Tier;
  orderDay: number;
  netUnitPrice: number;
  unitMargin: number;
}

export interface Allocation {
  day: number;
  orderId: string;
  lineNo: number;
  quantity: number;
}

export interface Pick extends Allocation {
  batchId: string;
  tourNo: number;
}

export interface PickTour {
  day: number;
  orderId: string;
  tourNo: number;
  /** Bin codes in visiting order. */
  baselineStops: string[];
  optimisedStops: string[];
  baselineDistance: number;
  optimisedDistance: number;
}

export interface DocumentLine {
  lineNo: number;
  quantity: number;
}

export interface Shipment {
  id: string;
  day: number;
  orderId: string;
  lines: DocumentLine[];
}

export interface InvoiceLine extends DocumentLine {
  netUnitPrice: number;
  amount: number;
}

export interface Invoice {
  id: string;
  shipmentId: string;
  day: number;
  orderId: string;
  lines: InvoiceLine[];
  amount: number;
}

export interface SimulationResult {
  policy: Policy;
  lines: PricedLine[];
  allocations: Allocation[];
  picks: Pick[];
  tours: PickTour[];
  shipments: Shipment[];
  invoices: Invoice[];
}
