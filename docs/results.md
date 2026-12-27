# Results

All data is simulated. The main dataset has 300 orders from 30 fictional customers over five days, simulated for six days. It uses seed 2027. Money excludes tax, and "m" means million.

## Findings for peak season

<!-- findings:start -->

**1. No policy ships more than another.** All four end with a fill rate of 80.0%. In this dataset picking sets that limit: the warehouse picks its full 3,928 cartons on each of the 6 days, 23,568 in total, and 2,600 cartons that were allocated are still in the racks at the end. The capacity is an assumption of the peak season condition. The policy only decides who gets the cartons that leave.

**2. The extra margin costs punctuality.** "Highest margin first" earns Rp 787.4 m gross margin, against Rp 737.7 m for "First come, first served". It delivers 28.7% of orders on time and in full, against 59.3%.

**3. Protecting Key customers is paid for by Small ones.** "Key customers first" lifts the Key fill rate to 90.2%, from 77.0% under "First come, first served". Small customers drop from 81.6% to 19.2%, and at least one customer receives nothing. It also earns the lowest margin, Rp 707.1 m, mainly because Key customers get the largest tier discount and all of the volume discounts.

**4. A confirmed carton can still arrive too late.** Allocations are final, but the picking queue is ranked again every day. Under "Key customers first", a carton reserved for a Small customer stays in the racks for 4.36 nights on average. Under "First come, first served" it stays 0.95 nights.

**5. The policy changes how far pickers walk.** The shortest possible routes add up to 21.8 km under "Highest margin first" and 16.5 km under "First come, first served". Ranking by margin splits orders over more days, so pickers go back for the same order more often. Compared with walking in order line sequence, the shortest route saves 23.2% under "First come, first served" and 10.8% under "Highest margin first".

<!-- findings:end -->

## What limits total shipments

A policy decides who gets the cartons. It does not decide how many leave. To find what does, each condition was run again with 10% more stock, with 10% more picking capacity, and with both.

<!-- limits:start -->

- **Peak season.** Picking is the limit. The pickers can take 3,928 cartons a day, 23,568 in 6 days, and exactly that many ship. A test run with 10% more stock ships nothing extra. With 10% more picking capacity it ships 2,352 cartons more.
- **Stock shortage.** Stock is the limit. All 24,143 cartons in stock ship, and 29,467 were ordered. A test run with 10% more picking capacity ships nothing extra. With 10% more stock it ships 2,194 cartons more.
- **Normal week.** Neither is a limit. All 29,467 cartons ordered are shipped.

| Cartons | Peak season | Stock shortage | Normal week |
| --- | --- | --- | --- |
| Ordered | 29,467 | 29,467 | 29,467 |
| In stock over the week | 26,469 | 24,143 | 36,461 |
| Picking capacity over the week | 3,928 x 6 = 23,568 | 5,402 x 6 = 32,412 | 6,384 x 6 = 38,304 |
| Shipped, under every policy | 23,568 | 24,143 | 29,467 |
| Extra with 10% more stock only | 0 | 2,194 | 0 |
| Extra with 10% more picking capacity only | 2,352 | 0 | 0 |
| Extra with 10% more of both | 2,352 | 2,194 | 0 |
| **Limit** | **picking** | **stock** | **neither** |

The same test on the 20 other seeds. A seed counts only if the statement holds under all four policies.

| Condition | Picking only | Stock only | Both | Neither | 10% more stock alone ships nothing extra | 10% more picking capacity alone ships more |
| --- | --- | --- | --- | --- | --- | --- |
| Peak season | 19 of 20 | 1 of 20 | 0 of 20 | 0 of 20 | 19 of 20 | 19 of 20 |
| Stock shortage | 0 of 20 | 20 of 20 | 0 of 20 | 0 of 20 | 0 of 20 | 0 of 20 |
| Normal week | 0 of 20 | 0 of 20 | 0 of 20 | 20 of 20 | 20 of 20 | 0 of 20 |

So picking is the usual limit of peak season, but not a certain one: it is the only limit in 19 of 20 seeds. When stock happens to be scarcer, more pickers do not help.

<!-- limits:end -->

## What if there were a little more in peak season?

The peak season of the main dataset, with more stock, more picking capacity, or both. The extra stock is spread over all batches.

<!-- what-if:start -->

| Peak season | Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- | --- |
| As it is | Cartons shipped | 23,568 | 23,568 | 23,568 | 23,568 |
|  | On time, in full | 59.3% | 31.0% | 53.7% | 28.7% |
|  | Gross margin | Rp 737.7 m | Rp 707.1 m | Rp 738.4 m | Rp 787.4 m |
| 10% more stock only | Cartons shipped | 23,568 | 23,568 | 23,568 | 23,568 |
|  | On time, in full | 59.7% | 33.0% | 58.7% | 30.3% |
|  | Gross margin | Rp 730.6 m | Rp 702.4 m | Rp 731.2 m | Rp 810.1 m |
| 10% more picking only | Cartons shipped | 25,920 | 25,920 | 25,920 | 25,920 |
|  | On time, in full | 68.0% | 37.7% | 59.3% | 34.3% |
|  | Gross margin | Rp 802.4 m | Rp 796.8 m | Rp 802.3 m | Rp 813.4 m |
| 10% more of both | Cartons shipped | 25,920 | 25,920 | 25,920 | 25,920 |
|  | On time, in full | 71.0% | 38.3% | 67.0% | 37.7% |
|  | Gross margin | Rp 810.1 m | Rp 791.7 m | Rp 808.5 m | Rp 841.6 m |

- **More stock alone does not ship more.** The total stays at 23,568 cartons, and the reserved cartons left in the racks grow from 2,600 to 3,882. What changes is which cartons are picked. 1 to 15 more orders arrive on time and in full, because more orders have all their cartons reserved in time. The margin falls slightly under "First come, first served", "Key customers first" and "Proportional", where the cartons that are picked earn less on average.
- **More picking capacity alone does.** Every policy ships 2,352 more cartons, delivers 17 to 26 more orders on time and in full, and earns Rp 26.0 m to Rp 89.7 m more.
- **Both together ship no more than picking capacity alone.** The extra stock changes the mix: compared with more picking capacity alone, on time and in full moves by +2 to +23 orders and the margin by -Rp 5.1 m to +Rp 28.3 m, depending on the policy.

More picking capacity improves all three measures under every policy in 19 of the 20 other seeds.

The cost of extra stock or extra pickers is not in these figures, so they do not say which one pays for itself.

<!-- what-if:end -->

## Is this just one lucky dataset?

The same simulation was run on 20 further datasets, seeds 1 to 20. This table counts how often each statement holds.

<!-- consistency:start -->

| Statement | Peak season | Stock shortage |
| --- | --- | --- |
| Total fill rate is the same under all four policies | 20 of 20 | 20 of 20 |
| First come, first served has the most orders on time, in full | 20 of 20 | 15 of 20 |
| Key customers first has the fewest orders on time, in full | 13 of 20 | 7 of 20 |
| Highest margin first has the fewest orders on time, in full | 7 of 20 | 0 of 20 |
| Highest margin first has the highest gross margin | 20 of 20 | 20 of 20 |
| Key customers first has the lowest gross margin | 20 of 20 | 20 of 20 |
| Key customers first gives Key customers their highest fill rate | 20 of 20 | 20 of 20 |
| Key customers first gives Small customers their lowest fill rate | 20 of 20 | 20 of 20 |
| Highest margin first gives Key customers their lowest fill rate | 20 of 20 | 20 of 20 |
| Highest margin first needs the most walking | 20 of 20 | 2 of 20 |
| Highest margin first saves the smallest share of walking | 20 of 20 | 18 of 20 |

<!-- consistency:end -->

Only the statements that hold in all 20 seeds are general patterns of peak season in this model. In a stock shortage some of them are weaker, as the last column shows. Which policy has the fewest orders on time and in full is not one of them: it is either "Key customers first" or "Highest margin first", and in the main dataset it is "Highest margin first".

## Results for the main dataset

"Picking delay" is the average number of nights an allocated carton stays in the racks. A carton that is never picked counts until the last simulated night, so its real wait would be longer.

<!-- demo:start -->

### Peak season

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 80.0% | 80.0% | 80.0% | 80.0% |
| On time, in full | 59.3% | 31.0% | 53.7% | 28.7% |
| Revenue | Rp 4,247.9 m | Rp 4,185.7 m | Rp 4,248.5 m | Rp 4,477.0 m |
| Gross margin | Rp 737.7 m | Rp 707.1 m | Rp 738.4 m | Rp 787.4 m |
| Fill rate, Key | 77.0% | 90.2% | 76.4% | 71.5% |
| Fill rate, Standard | 83.7% | 88.2% | 84.1% | 88.8% |
| Fill rate, Small | 81.6% | 19.2% | 82.7% | 88.5% |
| Worst-served customer | 46.2% | 0.0% | 52.4% | 63.6% |
| Waiting for stock, cartons | 3,299 | 3,299 | 3,299 | 3,299 |
| Waiting for picking, cartons | 2,600 | 2,600 | 2,600 | 2,600 |
| Picking delay, Key, nights | 1.31 | 0.00 | 1.31 | 1.48 |
| Picking delay, Standard, nights | 0.92 | 1.59 | 0.93 | 0.84 |
| Picking delay, Small, nights | 0.95 | 4.36 | 0.96 | 0.64 |
| Shortest walking distance | 16.5 km | 13.9 km | 17.0 km | 21.8 km |
| Walking distance saved | 23.2% | 22.3% | 23.4% | 10.8% |

### Stock shortage

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 81.9% | 81.9% | 81.9% | 81.9% |
| On time, in full | 71.3% | 54.7% | 66.0% | 68.0% |
| Revenue | Rp 4,395.2 m | Rp 4,380.9 m | Rp 4,392.9 m | Rp 4,403.7 m |
| Gross margin | Rp 763.3 m | Rp 749.0 m | Rp 761.0 m | Rp 771.8 m |
| Fill rate, Key | 78.3% | 85.8% | 79.0% | 73.3% |
| Fill rate, Standard | 86.1% | 79.1% | 85.5% | 90.7% |
| Fill rate, Small | 84.6% | 74.6% | 83.7% | 91.3% |
| Worst-served customer | 62.1% | 41.4% | 64.1% | 67.8% |
| Waiting for stock, cartons | 5,324 | 5,324 | 5,324 | 5,324 |
| Waiting for picking, cartons | 0 | 0 | 0 | 0 |
| Picking delay, Key, nights | 0.24 | 0.00 | 0.25 | 0.32 |
| Picking delay, Standard, nights | 0.13 | 0.08 | 0.11 | 0.09 |
| Picking delay, Small, nights | 0.16 | 1.33 | 0.17 | 0.04 |
| Shortest walking distance | 17.8 km | 17.4 km | 20.2 km | 20.1 km |
| Walking distance saved | 20.5% | 21.2% | 20.6% | 16.7% |

### Normal week

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 100.0% | 100.0% | 100.0% | 100.0% |
| On time, in full | 100.0% | 100.0% | 100.0% | 100.0% |
| Revenue | Rp 5,271.6 m | Rp 5,271.6 m | Rp 5,271.6 m | Rp 5,271.6 m |
| Gross margin | Rp 908.2 m | Rp 908.2 m | Rp 908.2 m | Rp 908.2 m |
| Fill rate, Key | 100.0% | 100.0% | 100.0% | 100.0% |
| Fill rate, Standard | 100.0% | 100.0% | 100.0% | 100.0% |
| Fill rate, Small | 100.0% | 100.0% | 100.0% | 100.0% |
| Worst-served customer | 100.0% | 100.0% | 100.0% | 100.0% |
| Waiting for stock, cartons | 0 | 0 | 0 | 0 |
| Waiting for picking, cartons | 0 | 0 | 0 | 0 |
| Picking delay, Key, nights | 0.01 | 0.00 | 0.01 | 0.01 |
| Picking delay, Standard, nights | 0.00 | 0.00 | 0.00 | 0.00 |
| Picking delay, Small, nights | 0.01 | 0.06 | 0.01 | 0.00 |
| Shortest walking distance | 19.8 km | 19.9 km | 19.8 km | 20.1 km |
| Walking distance saved | 22.9% | 22.8% | 22.9% | 22.5% |

<!-- demo:end -->

## Walking distance saved in peak season

The shortest route compared with walking in order line sequence. This is the short version of the range table below.

<!-- walking:start -->

| Peak season, 20 seeds | Median saved | Range |
| --- | --- | --- |
| First come, first served | 20.4% | 18.5% to 21.8% |
| Key customers first | 20.0% | 18.7% to 22.2% |
| Proportional | 20.5% | 18.7% to 22.4% |
| Highest margin first | 9.4% | 7.7% to 13.0% |

<!-- walking:end -->

"First come, first served" is the reference policy. "Highest margin first" saves much less, because it splits orders into many small rounds that leave little to optimise.

## Range over 20 datasets

Each cell shows the median, then the lowest and highest value.

<!-- range:start -->

### Peak season, 20 seeds

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 80.0% (76.9% to 80.0%) | 80.0% (76.9% to 80.0%) | 80.0% (76.9% to 80.0%) | 80.0% (76.9% to 80.0%) |
| On time, in full | 62.0% (52.3% to 71.7%) | 34.7% (28.3% to 47.0%) | 54.3% (38.0% to 60.0%) | 37.7% (30.0% to 48.7%) |
| Revenue | Rp 3,542.4 m (Rp 2,926.0 m to Rp 4,084.9 m) | Rp 3,552.6 m (Rp 2,907.2 m to Rp 4,100.0 m) | Rp 3,542.8 m (Rp 2,916.3 m to Rp 4,085.9 m) | Rp 3,708.2 m (Rp 2,984.9 m to Rp 4,239.5 m) |
| Gross margin | Rp 638.1 m (Rp 500.6 m to Rp 796.3 m) | Rp 622.7 m (Rp 486.1 m to Rp 775.5 m) | Rp 638.3 m (Rp 500.3 m to Rp 796.7 m) | Rp 684.5 m (Rp 524.4 m to Rp 867.1 m) |
| Fill rate, Key | 79.2% (74.5% to 83.6%) | 88.9% (78.7% to 96.9%) | 79.1% (73.9% to 84.1%) | 72.5% (69.0% to 77.1%) |
| Fill rate, Standard | 80.3% (75.4% to 84.3%) | 82.1% (74.1% to 87.3%) | 80.8% (75.3% to 84.8%) | 86.6% (82.2% to 92.2%) |
| Fill rate, Small | 80.2% (75.5% to 92.0%) | 24.4% (0.0% to 74.5%) | 80.5% (73.4% to 91.7%) | 90.9% (80.2% to 97.5%) |
| Worst-served customer | 34.1% (0.0% to 59.1%) | 0.0% (0.0% to 30.3%) | 34.0% (0.0% to 63.5%) | 60.0% (24.3% to 68.2%) |
| Waiting for stock, cartons | 4,314 (1,893 to 7,123) | 4,314 (1,893 to 7,123) | 4,314 (1,893 to 7,123) | 4,314 (1,893 to 7,123) |
| Waiting for picking, cartons | 1,492 (0 to 3,611) | 1,492 (0 to 3,611) | 1,492 (0 to 3,611) | 1,492 (0 to 3,611) |
| Picking delay, Key, nights | 0.99 (0.70 to 1.16) | 0.00 (0.00 to 0.08) | 0.99 (0.71 to 1.14) | 1.34 (0.87 to 1.92) |
| Picking delay, Standard, nights | 0.93 (0.68 to 1.26) | 1.61 (0.66 to 2.25) | 0.93 (0.66 to 1.25) | 0.58 (0.40 to 0.96) |
| Picking delay, Small, nights | 0.94 (0.57 to 1.22) | 4.03 (3.30 to 4.76) | 0.93 (0.56 to 1.22) | 0.37 (0.22 to 0.70) |
| Shortest walking distance | 16.6 km (15.7 km to 17.3 km) | 14.5 km (12.9 km to 16.8 km) | 17.6 km (15.8 km to 18.8 km) | 21.9 km (19.6 km to 23.8 km) |
| Walking distance saved | 20.4% (18.5% to 21.8%) | 20.0% (18.7% to 22.2%) | 20.5% (18.7% to 22.4%) | 9.4% (7.7% to 13.0%) |

### Stock shortage, 20 seeds

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 79.5% (75.8% to 85.4%) | 79.5% (75.8% to 85.4%) | 79.5% (75.8% to 85.4%) | 79.5% (75.8% to 85.4%) |
| On time, in full | 68.5% (63.0% to 77.3%) | 59.5% (53.3% to 69.7%) | 58.0% (44.7% to 68.0%) | 65.8% (57.0% to 74.3%) |
| Revenue | Rp 3,556.3 m (Rp 3,016.0 m to Rp 4,161.1 m) | Rp 3,550.4 m (Rp 3,011.3 m to Rp 4,153.5 m) | Rp 3,557.7 m (Rp 3,016.4 m to Rp 4,161.9 m) | Rp 3,566.1 m (Rp 3,021.8 m to Rp 4,170.5 m) |
| Gross margin | Rp 635.3 m (Rp 517.8 m to Rp 763.0 m) | Rp 629.5 m (Rp 512.8 m to Rp 754.2 m) | Rp 635.5 m (Rp 519.8 m to Rp 762.7 m) | Rp 643.4 m (Rp 525.7 m to Rp 771.9 m) |
| Fill rate, Key | 79.7% (71.7% to 85.4%) | 84.5% (78.5% to 90.0%) | 79.8% (71.8% to 85.1%) | 75.2% (64.5% to 80.9%) |
| Fill rate, Standard | 81.1% (73.5% to 87.0%) | 76.6% (69.2% to 82.8%) | 80.7% (72.2% to 86.8%) | 85.8% (76.2% to 90.8%) |
| Fill rate, Small | 80.8% (72.2% to 88.1%) | 69.8% (56.2% to 81.4%) | 80.4% (71.6% to 89.8%) | 88.6% (80.3% to 95.8%) |
| Worst-served customer | 35.7% (0.0% to 66.6%) | 23.3% (0.0% to 51.6%) | 43.1% (0.0% to 66.8%) | 54.1% (0.0% to 69.0%) |
| Waiting for stock, cartons | 5,905 (4,031 to 7,134) | 5,905 (4,031 to 7,134) | 5,905 (4,031 to 7,134) | 5,905 (4,031 to 7,134) |
| Waiting for picking, cartons | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) |
| Picking delay, Key, nights | 0.12 (0.02 to 0.27) | 0.00 (0.00 to 0.00) | 0.12 (0.02 to 0.29) | 0.22 (0.02 to 0.38) |
| Picking delay, Standard, nights | 0.13 (0.00 to 0.26) | 0.07 (0.00 to 0.37) | 0.13 (0.00 to 0.26) | 0.05 (0.00 to 0.14) |
| Picking delay, Small, nights | 0.12 (0.04 to 0.29) | 1.00 (0.15 to 2.00) | 0.11 (0.04 to 0.31) | 0.02 (0.00 to 0.07) |
| Shortest walking distance | 17.0 km (15.9 km to 18.1 km) | 16.5 km (15.5 km to 17.6 km) | 19.2 km (18.4 km to 20.6 km) | 18.8 km (17.6 km to 20.4 km) |
| Walking distance saved | 18.9% (17.3% to 20.0%) | 18.8% (17.6% to 21.4%) | 18.6% (16.6% to 20.7%) | 16.1% (14.2% to 20.3%) |

### Normal week, 20 seeds

| Measure | First come, first served | Key customers first | Proportional | Highest margin first |
| --- | --- | --- | --- | --- |
| Fill rate | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| On time, in full | 100.0% (100.0% to 100.0%) | 100.0% (96.7% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (97.7% to 100.0%) |
| Revenue | Rp 4,495.5 m (Rp 3,658.5 m to Rp 5,125.1 m) | Rp 4,495.5 m (Rp 3,658.5 m to Rp 5,125.1 m) | Rp 4,495.5 m (Rp 3,658.5 m to Rp 5,125.1 m) | Rp 4,495.5 m (Rp 3,658.5 m to Rp 5,125.1 m) |
| Gross margin | Rp 804.4 m (Rp 625.7 m to Rp 979.6 m) | Rp 804.4 m (Rp 625.7 m to Rp 979.6 m) | Rp 804.4 m (Rp 625.7 m to Rp 979.6 m) | Rp 804.4 m (Rp 625.7 m to Rp 979.6 m) |
| Fill rate, Key | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| Fill rate, Standard | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| Fill rate, Small | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| Worst-served customer | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) | 100.0% (100.0% to 100.0%) |
| Waiting for stock, cartons | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) |
| Waiting for picking, cartons | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) | 0 (0 to 0) |
| Picking delay, Key, nights | 0.02 (0.00 to 0.11) | 0.00 (0.00 to 0.00) | 0.02 (0.00 to 0.11) | 0.05 (0.00 to 0.16) |
| Picking delay, Standard, nights | 0.02 (0.00 to 0.09) | 0.00 (0.00 to 0.19) | 0.02 (0.00 to 0.09) | 0.00 (0.00 to 0.03) |
| Picking delay, Small, nights | 0.02 (0.00 to 0.12) | 0.17 (0.00 to 0.69) | 0.02 (0.00 to 0.12) | 0.00 (0.00 to 0.02) |
| Shortest walking distance | 19.5 km (18.6 km to 20.3 km) | 19.4 km (18.6 km to 20.1 km) | 19.5 km (18.6 km to 20.3 km) | 19.7 km (18.8 km to 20.7 km) |
| Walking distance saved | 21.5% (20.1% to 24.4%) | 21.6% (19.7% to 23.3%) | 21.5% (20.1% to 24.4%) | 20.6% (19.4% to 23.7%) |

<!-- range:end -->

## Limitations

- The data is generated, not observed. The size of each effect depends on the assumed prices, discounts, order sizes and stock levels.
- "Highest margin first" ranks by rupiah per carton, so it favours expensive products and customers with small discounts.
- The simulation stops after six days. Cartons still open at that point count as not shipped, although a real warehouse would continue.
- Customers wait without cancelling, so the lost goodwill of a late or missing delivery is not in the margin.
- Walking distance covers the route between bins only, not the time spent picking or packing.
