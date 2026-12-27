# Process Mapping

This project is not built on SAP and does not connect to it. Its steps are mapped to SAP SD and EWM process concepts, so that people who know those can find their way.

| Simulator step | SAP concept | What the simulator leaves out |
|---|---|---|
| Sales order | SD sales order | Order types, sales areas, credit check |
| Tier and volume discount | SD pricing (condition technique) | Condition records, pricing procedures, validity dates |
| Stock allocation, backorder | Availability check (ATP), backorder processing | Planned receipts, confirmed delivery dates, rescheduling by hand |
| Delivery | Outbound delivery | Delivery splits by route or shipping point |
| Picking | EWM warehouse task and warehouse order | Resources, waves, confirmation of each task |
| FIFO bin selection | EWM stock removal strategy | Other strategies, storage types, batch numbers |
| Goods issue | Post goods issue | Material and accounting documents |
| Invoice | SD billing document | Tax, output, posting to accounting |

## Where the comparison ends

- In an ERP system, an availability check can count on stock that has not arrived yet. The simulator only gives out stock that is in the warehouse.
- The four policies are fixed rankings. An ERP system lets a company combine and maintain such rules itself.
- The simulator plans one round per order. A real warehouse often groups the tasks of several orders.
