-- One row per policy: service, money, backorders and walking distance.
WITH allocated AS (
  SELECT policy_id, order_id, line_no, SUM(quantity) AS cartons
  FROM allocation
  GROUP BY policy_id, order_id, line_no
),
shipped AS (
  SELECT
    s.policy_id, s.order_id, sl.line_no,
    SUM(sl.quantity) AS cartons,
    SUM(CASE WHEN s.day <= o.requested_day THEN sl.quantity ELSE 0 END) AS cartons_on_time
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
  JOIN sales_order o USING (order_id)
  GROUP BY s.policy_id, s.order_id, sl.line_no
),
line_status AS (
  SELECT
    p.policy_id, l.order_id, o.customer_id, l.quantity AS ordered,
    COALESCE(a.cartons, 0) AS allocated,
    COALESCE(s.cartons, 0) AS shipped,
    COALESCE(s.cartons_on_time, 0) AS on_time
  FROM policy p
  CROSS JOIN sales_order_line l
  JOIN sales_order o USING (order_id)
  LEFT JOIN allocated a ON a.policy_id = p.policy_id AND a.order_id = l.order_id AND a.line_no = l.line_no
  LEFT JOIN shipped   s ON s.policy_id = p.policy_id AND s.order_id = l.order_id AND s.line_no = l.line_no
),
cartons AS (
  SELECT policy_id, SUM(ordered) AS ordered, SUM(allocated) AS allocated, SUM(shipped) AS shipped
  FROM line_status
  GROUP BY policy_id
),
otif AS (
  SELECT policy_id, COUNT(*) AS orders, SUM(is_otif) AS otif_orders
  FROM (
    SELECT policy_id, order_id, MIN(on_time = ordered) AS is_otif
    FROM line_status
    GROUP BY policy_id, order_id
  )
  GROUP BY policy_id
),
money AS (
  SELECT
    i.policy_id,
    SUM(il.amount) AS revenue,
    SUM(il.amount - il.quantity * p.unit_cost) AS gross_margin
  FROM invoice i
  JOIN invoice_line il USING (policy_id, invoice_id)
  JOIN shipment s USING (policy_id, shipment_id)
  JOIN sales_order_line l ON l.order_id = s.order_id AND l.line_no = il.line_no
  JOIN product p USING (product_id)
  GROUP BY i.policy_id
),
customer_ranking AS (
  SELECT
    policy_id, customer_id,
    1.0 * SUM(shipped) / SUM(ordered) AS fill_rate,
    ROW_NUMBER() OVER (
      PARTITION BY policy_id
      ORDER BY 1.0 * SUM(shipped) / SUM(ordered), customer_id
    ) AS worst_rank
  FROM line_status
  GROUP BY policy_id, customer_id
),
walking AS (
  SELECT policy_id, SUM(baseline_m) AS baseline_m, SUM(optimised_m) AS optimised_m
  FROM pick_tour
  GROUP BY policy_id
)
SELECT
  p.policy_id                                               AS policy,
  p.name                                                    AS policy_name,
  c.ordered                                                 AS ordered_cartons,
  c.allocated                                               AS allocated_cartons,
  c.shipped                                                 AS shipped_cartons,
  1.0 * c.shipped / c.ordered                               AS fill_rate,
  o.orders                                                  AS orders,
  o.otif_orders                                             AS otif_orders,
  1.0 * o.otif_orders / o.orders                            AS otif,
  COALESCE(m.revenue, 0)                                    AS revenue,
  COALESCE(m.gross_margin, 0)                               AS gross_margin,
  c.ordered - c.shipped                                     AS backorder_cartons,
  c.ordered - c.allocated                                   AS waiting_for_stock,
  c.allocated - c.shipped                                   AS waiting_for_picking,
  w.customer_id                                             AS worst_customer_id,
  w.fill_rate                                               AS worst_customer_fill_rate,
  COALESCE(d.baseline_m, 0)                                 AS baseline_distance,
  COALESCE(d.optimised_m, 0)                                AS optimised_distance,
  COALESCE(1.0 * (d.baseline_m - d.optimised_m) / d.baseline_m, 0) AS distance_saved
FROM policy p
JOIN cartons c USING (policy_id)
JOIN otif o USING (policy_id)
JOIN customer_ranking w ON w.policy_id = p.policy_id AND w.worst_rank = 1
LEFT JOIN money m ON m.policy_id = p.policy_id
LEFT JOIN walking d ON d.policy_id = p.policy_id
ORDER BY p.sort_order;
