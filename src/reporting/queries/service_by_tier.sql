-- Fill rate and picking delay per customer tier.
-- A reserved carton that stays in the racks overnight counts as one carton-day.
WITH line_day AS (
  SELECT policy_id, order_id, line_no, day, quantity AS allocated, 0 AS shipped
  FROM allocation
  UNION ALL
  SELECT s.policy_id, s.order_id, sl.line_no, s.day, 0, sl.quantity
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
),
tier_day AS (
  SELECT
    p.policy_id, t.tier, c.day,
    COALESCE(SUM(m.allocated), 0) AS allocated,
    COALESCE(SUM(m.shipped), 0) AS shipped
  FROM policy p
  CROSS JOIN customer_tier t
  CROSS JOIN calendar c
  LEFT JOIN (
    SELECT ld.*, cu.tier
    FROM line_day ld
    JOIN sales_order o USING (order_id)
    JOIN customer cu USING (customer_id)
  ) m ON m.policy_id = p.policy_id AND m.tier = t.tier AND m.day = c.day
  GROUP BY p.policy_id, t.tier, c.day
),
reserved AS (
  SELECT
    policy_id, tier, allocated, shipped,
    SUM(allocated - shipped) OVER (PARTITION BY policy_id, tier ORDER BY day) AS reserved_overnight
  FROM tier_day
),
tier_total AS (
  SELECT
    policy_id, tier,
    SUM(allocated) AS allocated,
    SUM(shipped) AS shipped,
    SUM(reserved_overnight) AS reserved_carton_days
  FROM reserved
  GROUP BY policy_id, tier
),
demand AS (
  SELECT cu.tier, SUM(l.quantity) AS ordered
  FROM sales_order_line l
  JOIN sales_order o USING (order_id)
  JOIN customer cu USING (customer_id)
  GROUP BY cu.tier
)
SELECT
  p.policy_id                                                    AS policy,
  t.tier                                                         AS tier,
  COALESCE(d.ordered, 0)                                         AS ordered_cartons,
  tt.shipped                                                     AS shipped_cartons,
  COALESCE(1.0 * tt.shipped / d.ordered, 0)                      AS fill_rate,
  tt.allocated - tt.shipped                                      AS waiting_for_picking,
  tt.reserved_carton_days                                        AS reserved_carton_days,
  COALESCE(1.0 * tt.reserved_carton_days / NULLIF(tt.allocated, 0), 0) AS average_picking_delay
FROM tier_total tt
JOIN policy p USING (policy_id)
JOIN customer_tier t USING (tier)
LEFT JOIN demand d ON d.tier = tt.tier
ORDER BY p.sort_order, t.tier_rank;
