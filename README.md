# Order Allocation and Warehouse Simulator

When stock and picking capacity are not enough during peak season, who should be served first, and what does each choice cost?

A fictional food and beverage distributor faces the demand spike before Eid. This web app runs the same 300 orders through four allocation policies, from sales order to invoice, and shows what each policy costs. All data is simulated.

![The overview page: the question, and four delivery notes that compare the policies](docs/images/overview.png)

## Key finding

<!-- finding:start -->

**In peak season, the policy decides who gets the goods, not how much leaves.** All four policies ship the same 23,568 of 29,467 cartons. What changes is who waits, and what the week earns.

| Peak season | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Orders on time, in full | 178 of 300 | 93 of 300 | 161 of 300 | 86 of 300 |
| Gross margin | Rp 737.7 million | Rp 707.1 million | Rp 738.4 million | Rp 787.4 million |
| Small customers received | 81.6% | 19.2% | 82.7% | 88.5% |
| Worst-served customer received | 46.2% | 0.0% | 52.4% | 63.6% |

- "First come, first served" delivers the most orders on time. "Highest margin first" earns Rp 49,647,330 more and leaves 92 more orders late or incomplete.
- "Key customers first" gives Key customers 90.2% of their order, and Small customers 19.2%.
- Picking is the limit. The pickers can take 3,928 cartons a day, 23,568 in 6 days, and exactly that many ship. A test run with 10% more stock ships nothing extra. With 10% more picking capacity it ships 2,352 cartons more.
- The shortest picking route saves 20.4% of the walking distance under "First come, first served" (median of 20 datasets, range 18.5% to 21.8%).

The first two patterns also hold in all 20 further datasets, with other amounts. Picking is the only limit in 19 of the 20: in the rest, stock is.

<!-- finding:end -->

The full results, with 20 further datasets and the limitations, are in [docs/results.md](docs/results.md).

## What you can do in it

- **Overview:** compare the four policies for peak season.
- **Simulate:** choose a week and a policy, and play six days in the warehouse.
- **Warehouse:** see the walking route of an order in list order and by the shortest path.
- **Order trace:** follow one order through reservation, picking, delivery and invoice, backorders included.
- **Method:** read the rules, the definitions and the limits. Every report shows its SQL query.

![The simulated warehouse on day 3 of peak season, next to the delivery note of that day](docs/images/simulate.png)

## Why it exists

"First come, first served" sounds fair, but it hides who pays for a shortage. The project makes that visible, so that a sales, warehouse and finance manager can discuss the same numbers.

The process is sales order, pricing, stock allocation, backorder, picking, delivery (goods issue) and invoice. It is not built on SAP and does not connect to it. The steps are [mapped to SAP SD and EWM process concepts](docs/process-mapping.md).

## How the numbers are checked

- The expected results of five scenarios were calculated outside the code, before the simulator was run. All four policies must match them.
- Every measure is calculated twice, in TypeScript and in SQL, and both must agree to the last carton and rupiah.
- Random scenarios test rules such as "never pick more than the daily capacity" and "never invoice more than was shipped".
- The figures in this file, in the results and on the overview page are written by scripts. The checks fail if they no longer match.

## Run it

You need Node.js 22.13 or later.

```
npm install
npm run dev
```

`npm run verify` runs the type check, lint, all tests, the document checks and the production build. The browser tests use an installed Microsoft Edge. Set `BROWSER_CHANNEL` to use another Chromium browser. `npm run test:other-browsers` downloads Firefox and WebKit, the engine of Safari, and runs the same tests there.

The app is static: React, TypeScript and SQLite in the browser (sql.js). There is no server, login or tracking.

## Limitations

- The data is generated. The size of each effect depends on assumed prices, order sizes, stock and picking capacity.
- That picking is the bottleneck in peak season follows from those assumptions. It is not a finding about real warehouses.
- Customers never cancel, and the cost of lost goodwill, extra stock or extra pickers is not included.
- One warehouse, six days, no tax, no returns and no transport planning.

## Documents

- [Business requirements](docs/business-requirements.md)
- [Business decisions](docs/decisions.md)
- [Process flow](docs/process-flow.md)
- [UAT scenarios](docs/uat-scenarios.md)
- [Process mapping](docs/process-mapping.md)
- [Results](docs/results.md)

## Licence

The code of this project is under the [MIT licence](LICENSE). The parts it uses keep their own licences:

- Fonts: Barlow Condensed and Kalam, SIL Open Font License 1.1, in [public/font-licences.txt](public/font-licences.txt).
- Libraries: React and sql.js, MIT licence. The build adds their texts to the site as `library-licences.txt`.
