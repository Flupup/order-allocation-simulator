# UAT Scenarios

These scenarios check the requirements in [business-requirements.md](business-requirements.md). All data is simulated.

- **Automated:** a script or test ran the scenario and compared the result.
- **Pending:** the product owner has not checked it yet.

## Business rules

Each scenario is small enough to calculate by hand. The expected results were calculated before the simulator was run, and are never adjusted to fit it. The products cost Rp 80,000 and have a list price of Rp 100,000, unless stated otherwise.

<!-- golden:start -->

| Test | Requirement | Steps | Policy | Expected result | Actual result | Status |
| --- | --- | --- | --- | --- | --- | --- |
| UAT-01 | BR-01 to BR-03, BR-14, BR-15 | Three orders, enough stock and capacity. One product costs Rp 35,000 and lists at Rp 50,000 | All four | 100% shipped, 3 of 3 on time in full, revenue Rp 8,153,000, margin Rp 1,603,000, walk 48 m | 100% shipped, 3 of 3 on time in full, revenue Rp 8,153,000, margin Rp 1,603,000, walk 48 m | Automated |
| UAT-02 | BR-04, BR-06 | 100 cartons in stock. A (Small) orders 60, B (Small) 45, C (Key) 45 | First come, first served | A 60, B 40, C 0, revenue Rp 9,820,000, margin Rp 1,820,000, 1 of 3 on time in full | A 60, B 40, C 0, revenue Rp 9,820,000, margin Rp 1,820,000, 1 of 3 on time in full | Automated |
| UAT-03 | BR-04, BR-05, BR-06 | 100 cartons in stock. A (Small) orders 60, B (Small) 45, C (Key) 45 | Key customers first | A 55, B 0, C 45, revenue Rp 9,610,000, margin Rp 1,610,000, 1 of 3 on time in full | A 55, B 0, C 45, revenue Rp 9,610,000, margin Rp 1,610,000, 1 of 3 on time in full | Automated |
| UAT-04 | BR-04, BR-06 | 100 cartons in stock. A (Small) orders 60, B (Small) 45, C (Key) 45 | Proportional | A 40, B 30, C 30, revenue Rp 9,730,000, margin Rp 1,730,000, 0 of 3 on time in full | A 40, B 30, C 30, revenue Rp 9,730,000, margin Rp 1,730,000, 0 of 3 on time in full | Automated |
| UAT-05 | BR-04, BR-06 | 100 cartons in stock. A (Small) orders 60, B (Small) 45, C (Key) 45 | Highest margin first | A 55, B 45, C 0, revenue Rp 9,835,000, margin Rp 1,835,000, 1 of 3 on time in full | A 55, B 45, C 0, revenue Rp 9,835,000, margin Rp 1,835,000, 1 of 3 on time in full | Automated |
| UAT-06 | BR-02, BR-07, BR-09, BR-15 | A Standard customer orders 100 cartons for day 2. 60 are in stock, 40 arrive on day 3 | All four | 60 cartons on day 1 for Rp 5,703,600, 40 on day 3 for Rp 3,802,400, 0 of 1 on time in full | 60 cartons on day 1 for Rp 5,703,600, 40 on day 3 for Rp 3,802,400, 0 of 1 on time in full | Automated |
| UAT-07 | BR-10, BR-11 | Enough stock, 70 cartons picked per day. A (Small), B (Standard) and C (Key) order 40 each | First come, first served; Proportional; Highest margin first | Day 1: A 40, B 30, C 0. Day 2: A 0, B 10, C 40. 1 of 3 on time in full | Day 1: A 40, B 30, C 0. Day 2: A 0, B 10, C 40. 1 of 3 on time in full | Automated |
| UAT-08 | BR-10, BR-11 | The same | Key customers first | Day 1: A 0, B 30, C 40. Day 2: A 40, B 10, C 0. 1 of 3 on time in full | Day 1: A 0, B 30, C 40. Day 2: A 40, B 10, C 0. 1 of 3 on time in full | Automated |
| UAT-09 | BR-12, BR-13 | One order of four products. The first product has old stock in A04-08 and newer stock in A01-02 | All four | 6 cartons from A04-08, then 4 from A01-02. Walk 164 m in list order, 76 m by the shortest route | 6 cartons from A04-08, then 4 from A01-02. Walk 164 m in list order, 76 m by the shortest route | Automated |
| UAT-10 | BR-08, BR-11 | 40 cartons in stock, 10 picked per day. A (Small) orders 30 on day 1, C (Key) orders 20 on day 2 | Key customers first | Reserved: A 30 on day 1, C 10 on day 2, nothing taken back. Picked: A 10 on day 1, C 10 on day 2, A 10 on day 3 | Reserved: A 30 on day 1, C 10 on day 2, nothing taken back. Picked: A 10 on day 1, C 10 on day 2, A 10 on day 3 | Automated |

<!-- golden:end -->

## The four policies on the main dataset

<!-- dataset:start -->

| Test | Requirement | Steps | Expected result | Actual result | Status |
| --- | --- | --- | --- | --- | --- |
| UAT-11 | BR-16 | Run peak season under all four policies | All four are measured against the same ordered cartons | 29,467 cartons ordered and 23,568 shipped under each policy | Automated |
| UAT-12 | BR-18 | Compare how long reserved cartons wait for picking in peak season | Small customers wait longer under Key customers first than under First come, first served | 4.36 nights against 0.95 | Automated |
| UAT-13 | BR-17 | Run the normal week under all four policies | Every order arrives on time and in full | 300 of 300 orders under every policy | Automated |
| UAT-14 | BR-23 | Calculate every measure of peak season in TypeScript and in SQL | Both agree exactly, for every policy | 17 measures for each of 4 policies are equal | Automated |

<!-- dataset:end -->

## Pages and controls

These run in a real browser at four widths: 360, 768, 1024 and 1440 px. The last column names the automated test.

| Test | Requirement | Steps | Expected result | Actual result | Status | Checked by |
|---|---|---|---|---|---|---|
| UAT-15 | BR-16 | Open the overview | Four policies next to each other, on the same peak season orders, without starting a simulation | As expected | Automated | "Overview compares four policies without starting a simulation" |
| UAT-16 | BR-17, BR-19 | Simulate, "Key customers first", press Next day six times | A delivery note per day, then a ledger with every measure and the worst-served shops | As expected | Automated | "Next day walks through the week and ends at the ledger" |
| UAT-17 | BR-17 | Simulate, normal week, skip to the results | Everyone is served on time, and no shop is named as served worst | As expected | Automated | "the normal week ends with everyone served, and blames nobody" |
| UAT-18 | BR-20 | Order trace, order SO048, "Key customers first" | The order can be followed from reservation to invoice, day by day | As expected | Automated | "Order trace follows one order from reservation to invoice" |
| UAT-19 | BR-21 | Overview, open View SQL | The query that produced the figures | As expected | Automated | "View SQL shows the query that ran" |
| UAT-20 | BR-13 | Warehouse, choose another order | Both routes are drawn again, each with its distance | As expected | Automated | "Warehouse shows both routes for a chosen order, round by round" |
| UAT-21 | BR-24 | Play a week with the keyboard only | Every control can be reached and used | As expected | Automated | "every control works from the keyboard" |
| UAT-22 | BR-22 | Play a week to the end, then start over and skip to the results | Both give the same delivery note and the same picture | As expected | Automated | "playing to the end shows exactly what Skip to results shows" |
| UAT-23 | BR-24 | Simulate on a small screen, press Next day | The result and the stamp of the day are in view together with the scene | As expected | Automated | "on small screens the day's result and stamp are in view together with the scene" |
| UAT-24 | BR-25 | Open every page with results | Each one says that the data is simulated | As expected | Automated | "every page with results says that its data is simulated" |

## Acceptance by the product owner

| Test | Requirement | Steps | Expected result | Actual result | Status |
|---|---|---|---|---|---|
| UAT-25 | BR-16, BR-19 | Read the overview on a phone for one minute, without clicking | The question and the trade-off are clear | | Pending |
| UAT-26 | BR-04, BR-11 | Play peak season under two policies | It is clear who is served, who waits, and why | | Pending |
| UAT-27 | BR-20 | Follow one late order in the order trace | The reason for the delay is clear | | Pending |
| UAT-28 | BR-01 to BR-15 | Compare the house rules on the Method page with the decisions | The rules are the ones that were decided | | Pending |
