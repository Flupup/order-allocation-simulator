-- The five customers with the lowest fill rate under each policy.
WITH shipped AS (
  SELECT s.policy_id, o.customer_id, SUM(sl.quantity) AS cartons
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
  JOIN sales_order o USING (order_id)
  GROUP BY s.policy_id, o.customer_id
),
ordered AS (
  SELECT o.customer_id, COUNT(DISTINCT o.order_id) AS orders, SUM(l.quantity) AS cartons
  FROM sales_order o
  JOIN sales_order_line l USING (order_id)
  GROUP BY o.customer_id
),
ranked AS (
  SELECT
    p.policy_id, p.sort_order, o.customer_id, o.orders,
    o.cartons AS ordered_cartons,
    COALESCE(s.cartons, 0) AS shipped_cartons,
    1.0 * COALESCE(s.cartons, 0) / o.cartons AS fill_rate,
    ROW_NUMBER() OVER (
      PARTITION BY p.policy_id
      ORDER BY 1.0 * COALESCE(s.cartons, 0) / o.cartons, o.customer_id
    ) AS position
  FROM policy p
  CROSS JOIN ordered o
  LEFT JOIN shipped s ON s.policy_id = p.policy_id AND s.customer_id = o.customer_id
)
SELECT
  r.policy_id AS policy, r.position, r.customer_id, c.name AS customer_name, c.tier,
  r.orders, r.ordered_cartons, r.shipped_cartons, r.fill_rate
FROM ranked r
JOIN customer c USING (customer_id)
WHERE r.position <= 5
ORDER BY r.sort_order, r.position;
