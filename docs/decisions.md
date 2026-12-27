# Business Decisions

Five business rules shape every result in the Order Allocation and Warehouse Simulator. Each one had a reasonable alternative. This page records what was chosen, why, and what the alternative would have changed.

**Decided by:** Ricky Kosasih, product owner and business analyst
**Date:** 27 December 2026

| # | Question | Decision |
|---|---|---|
| D1 | May an order be shipped in parts? | Yes, ship what is available |
| D2 | What happens to the unfulfilled remainder? | It stays open as a backorder until the simulation ends |
| D3 | Can allocated stock be taken away by a more important order that arrives later? | No, an allocation is final |
| D4 | Is the volume discount based on ordered or shipped quantity? | Ordered quantity |
| D5 | How is a customer's priority decided? | By customer tier: Key, Standard, Small |

## D1. Partial shipment is allowed

**Reason:** During peak demand, stores would rather receive some of their goods now than wait for a complete order.

**Alternative:** Hold the order until it is complete. This means fewer deliveries and invoices, but available stock sits in the warehouse while customers wait.

**Consequence of this decision:** One order can produce several deliveries and several invoices.

## D2. The remainder stays open as a backorder

**Reason:** The demand is still there, so a late delivery is better than a lost sale.

**Alternative:** Cancel the remainder on the same day. There is no queue to manage, but the sale is lost.

**Consequence of this decision:** Backorders compete with new orders for stock that arrives later. An order completed late counts towards fill rate, but not as on time in full.

## D3. An allocation is final

**Reason:** Customers cannot rely on our confirmation if allocated stock can be taken away later.

**Alternative:** Let a more important order take stock that was allocated earlier but not yet picked. Key customers are better protected, but earlier confirmations can be broken.

**Consequence of this decision:** A Key customer who orders late can miss out on stock already allocated to a smaller customer. The picking queue is still ranked again every day, so a smaller customer keeps its stock but can receive it later. The simulator measures that delay.

## D4. The volume discount follows the ordered quantity

**Reason:** The customer met the discount requirement when ordering, and the stock shortage is our issue, not theirs.

**Alternative:** Base the discount on what is shipped. Revenue would be slightly higher, but customers would pay more per carton because of our shortage.

**Consequence of this decision:** A delivery of fewer than 50 cartons keeps the 3% volume discount if the order line was for 50 or more.

**Example:** A Standard customer orders 100 cartons at a list price of Rp 100,000. The first delivery is 60 cartons and the second is 40. The second is invoiced at Rp 95,060 per carton. Under the alternative it would be Rp 98,000, which is Rp 117,600 more for the same 40 cartons.

## D5. Priority follows customer tier

**Reason:** Priority should reflect the long-term relationship, not the size of a single order.

**Alternative:** Rank by order value. Large orders go first, but a Key customer placing a small order could be served last.

**Consequence of this decision:** Under the "Key customers first" policy, a large order from a Small customer waits behind any order from a Key or Standard customer.
