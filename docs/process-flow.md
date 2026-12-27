# Process Flow

This is how an order moves from sales order to invoice in the Order Allocation and Warehouse Simulator. Steps 3 to 7 repeat every simulated day. Decision numbers (D1 to D5) refer to [decisions.md](decisions.md).

```mermaid
flowchart TD
    A[1. Sales order] --> B[2. Pricing]
    B --> D
    C[3. Receive stock] --> D[4. Allocate stock by policy]
    D --> E{Enough stock<br/>for the line?}
    E -->|Yes, or part of it| H{Picking capacity<br/>left today?}
    E -->|Remainder or none| G[Backorder]
    G -->|Next day| D
    H -->|Yes| F[5. Pick, oldest stock first]
    H -->|No, or only for part| K[Wait, stock stays reserved]
    K -->|Next day| H
    F --> I[6. Delivery and goods issue]
    I --> J[7. Invoice shipped quantity]
```

## Steps

| Step | What happens | Input | Output | Exception |
|---|---|---|---|---|
| 1. Sales order | A customer orders one or more products and asks for a delivery day. | Customer, products, quantities, requested day | Open order lines | None |
| 2. Pricing | The tier discount is applied, then the volume discount. | List price, customer tier, ordered quantity | Net unit price per line | A line below 50 cartons gets no volume discount |
| 3. Receive stock | Stock due today becomes available. | Stock batches with today's receipt day | Available stock per product and bin | No receipt today: continue with the stock on hand |
| 4. Allocate stock | Available stock is assigned to open lines, ranked by the policy. Backorders from earlier days take part. | Available stock, open lines, policy | Allocated quantity per line | Not enough stock: allocate what is available (D1). The remainder becomes a backorder (D2). An allocation is never withdrawn (D3) |
| 5. Pick | Allocated cartons are collected, oldest stock first, up to the daily capacity. | Allocated lines, bins, daily capacity | Picked quantity, pick tours, walking distance | Capacity runs out: pick what fits and continue the next day |
| 6. Delivery and goods issue | Everything picked today leaves the warehouse today. | Picked quantity | Shipment per order, lower stock | Nothing picked for an order: no shipment today |
| 7. Invoice | The shipped quantity is invoiced on the same day. | Shipped quantity, net unit price | Invoice per shipment | Partial shipment: invoice only what was shipped, and keep the volume discount earned by the ordered quantity (D4) |

## Two reasons to wait

An order can be late for two different reasons, and the policy affects both.

- **Waiting for stock:** the line has no allocation yet. It is a backorder and competes again when new stock arrives.
- **Waiting for picking:** the line has its stock, but the warehouse has no capacity left today. The stock stays reserved. Each day the policy decides again which allocated lines are picked first.

## Example

A Standard customer orders 100 cartons on day 1 and asks for delivery on day 2. The list price is Rp 100,000. The warehouse has 60 cartons, and 40 more arrive on day 3.

| Day | Allocated | Shipped | Invoiced | Still open |
|---|---|---|---|---|
| 1 | 60 cartons | 60 cartons | Rp 5,703,600 | 40 cartons |
| 2 | 0 cartons | 0 cartons | Rp 0 | 40 cartons |
| 3 | 40 cartons | 40 cartons | Rp 3,802,400 | 0 cartons |

The net unit price is Rp 95,060: 2% tier discount, then 3% volume discount. The order ends with a 100% fill rate, but it is not on time in full because the last 40 cartons arrived after day 2.
