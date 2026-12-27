-- Cartons still open at the end of each day, and what they are waiting for.
WITH movement AS (
  SELECT p.policy_id, o.order_day AS day, l.quantity AS ordered, 0 AS allocated, 0 AS shipped
  FROM policy p
  CROSS JOIN sales_order o
  JOIN sales_order_line l USING (order_id)
  UNION ALL
  SELECT policy_id, day, 0, quantity, 0
  FROM allocation
  UNION ALL
  SELECT s.policy_id, s.day, 0, 0, sl.quantity
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
),
per_day AS (
  SELECT
    p.policy_id, p.sort_order, c.day,
    COALESCE(SUM(m.ordered), 0) AS ordered,
    COALESCE(SUM(m.allocated), 0) AS allocated,
    COALESCE(SUM(m.shipped), 0) AS shipped
  FROM policy p
  CROSS JOIN calendar c
  LEFT JOIN movement m ON m.policy_id = p.policy_id AND m.day = c.day
  GROUP BY p.policy_id, p.sort_order, c.day
)
SELECT
  policy_id                                 AS policy,
  day,
  ordered                                   AS ordered_cartons,
  allocated                                 AS allocated_cartons,
  shipped                                   AS shipped_cartons,
  SUM(ordered - allocated) OVER so_far      AS waiting_for_stock,
  SUM(allocated - shipped) OVER so_far      AS waiting_for_picking,
  SUM(ordered - shipped) OVER so_far        AS backorder_cartons
FROM per_day
WINDOW so_far AS (PARTITION BY policy_id ORDER BY day)
ORDER BY sort_order, day;
