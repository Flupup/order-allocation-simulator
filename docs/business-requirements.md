# Business Requirements

**Project:** Order Allocation and Warehouse Simulator
**Owner:** Ricky Kosasih
**Data:** Simulated. The company, customers and products are fictional.

## 1. Problem

A food and beverage distributor faces a demand spike before Eid. Two things run short at the same time: stock, and the number of cartons the warehouse can pick in a day. Someone has to wait.

> When stock and picking capacity are not enough during peak season, who should be served first, and what does each choice cost?

A simple rule such as "first come, first served" hides its cost. The simulator makes that cost visible by running four allocation policies on the same orders and comparing the results.

## 2. Scope

The simulator covers this process, day by day:

Sales order > pricing > stock allocation > backorder > picking > delivery (goods issue) > invoice

It has three conditions (normal week, stock shortage, peak season) and four policies:

| Policy | Who is served first |
|---|---|
| First come, first served | The earliest order |
| Key customers first | Key, then Standard, then Small customers |
| Proportional | Everyone gets a share in proportion to what they ordered |
| Highest margin first | The order line that earns the most per carton |

## 3. Stakeholders

These are the fictional distributor's roles.

| Stakeholder | What they need to know |
|---|---|
| Sales manager | Which customers are served, and which are let down |
| Warehouse manager | How much can be picked per day, and how far pickers walk |
| Finance manager | Revenue, margin, and whether invoices match shipments |
| Supply chain manager | What each policy costs, and which one to choose |
| Customer | How much of the order arrives, and when |

## 4. Requirements

The last column points to the matching rule in [decisions.md](decisions.md).

### Pricing

| ID | Requirement | Decision |
|---|---|---|
| BR-01 | Apply a tier discount to the list price: Key 5%, Standard 2%, Small 0%. | |
| BR-02 | Apply a further 3% to the discounted price when the ordered line quantity is 50 cartons or more. | D4 |
| BR-03 | Round the net unit price half up to a whole rupiah after each discount step. | |

### Allocation and backorders

| ID | Requirement | Decision |
|---|---|---|
| BR-04 | Allocate available stock each day to open order lines, ranked by the selected policy. | |
| BR-05 | Under "Key customers first", rank by customer tier, then by order sequence. | D5 |
| BR-06 | Allocate part of a line when stock does not cover all of it. | D1 |
| BR-07 | Keep the unfulfilled remainder open, and include it in the allocation of later days. | D2 |
| BR-08 | Never take allocated stock away from an order line. | D3 |
| BR-09 | Never allocate stock before it is received, or before the order day. | |

### Picking

| ID | Requirement | Decision |
|---|---|---|
| BR-10 | Limit the cartons picked per day to the daily capacity. Continue unfinished lines the next day. | D1 |
| BR-11 | Release allocated lines for picking in the order of the selected policy. "Proportional" uses order sequence. Rank the queue again every day. | D3 |
| BR-12 | Pick the oldest stock of a product first (FIFO). | |
| BR-13 | Calculate the walking distance of each pick tour twice: in order line sequence, and by the shortest possible route. A tour has at most 10 stops. | |

### Delivery and invoice

| ID | Requirement | Decision |
|---|---|---|
| BR-14 | Issue and invoice picked goods on the day they are picked. | |
| BR-15 | Invoice exactly the quantity shipped, at the net unit price. | D4 |

### Analysis

| ID | Requirement | Decision |
|---|---|---|
| BR-16 | Compare all four policies on the same orders, stock and capacity. | |
| BR-17 | Report the measures in section 5 for every condition and policy. | |
| BR-18 | Report how long allocated cartons wait for picking, by customer tier. | D3 |
| BR-19 | Show which customers were served and which were not. | |
| BR-20 | Trace any order from order to invoice, including its backorders. | |
| BR-21 | Show the SQL query behind each report. | |

### Quality

| ID | Requirement | Decision |
|---|---|---|
| BR-22 | Give identical results for identical inputs. | |
| BR-23 | Calculate every measure in two independent ways, and require both to match exactly. | |
| BR-24 | Work on phone, tablet and desktop, and with a keyboard only. | |
| BR-25 | Label the data as simulated on every results page. | |

## 5. Measures

| Measure | Definition |
|---|---|
| Fill rate | Cartons shipped by the end / cartons ordered |
| OTIF (on time, in full) | Orders with every line fully shipped on or before the requested day / all orders |
| Revenue | Sum of invoices, excluding tax |
| Gross margin | Sum of (net unit price - unit cost) x shipped quantity |
| Backorder | Cartons ordered but not shipped by the end, split into "waiting for stock" (not allocated) and "waiting for picking" (allocated, not picked) |
| Picking delay | Average nights an allocated carton stays in the racks, by customer tier. A carton that is never picked counts until the last night, so its real wait would be longer |
| Fill rate by tier | Fill rate for Key, Standard and Small customers separately |
| Worst-served customer | The customer with the lowest fill rate |
| Picking distance saved | (Line sequence distance - shortest distance) / line sequence distance |

Total fill rate can be nearly the same for every policy, because a policy changes who gets the stock, not how much there is. The other measures show the trade-off.

## 6. Assumptions

- Quantities are whole cartons, and money is whole rupiah.
- There is one warehouse, with 4 aisles of 10 bays.
- Picking capacity is the same every day and is counted in cartons.
- Each order is picked separately, with one tour per order per day unless it has more than 10 stops.
- Goods picked today reach the customer today. Transport time is not modelled.
- Customers do not cancel or change orders while they wait.
- Prices, discounts and costs do not change during the simulation.

## 7. Out of scope

Tax, returns, transport planning, multiple warehouses, demand forecasting, user accounts, file import, real company data, and a connection to any ERP system.
