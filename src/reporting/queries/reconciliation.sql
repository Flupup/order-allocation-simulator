-- Do orders, picks, shipments and invoices agree?
-- The expected value is priced again here from the list price, independently of the invoices.
WITH tier_price AS (
  SELECT
    l.order_id, l.line_no, l.quantity,
    (p.list_price * (10000 - t.discount_bps) + 5000) / 10000 AS price
  FROM sales_order_line l
  JOIN product p USING (product_id)
  JOIN sales_order o USING (order_id)
  JOIN customer c USING (customer_id)
  JOIN customer_tier t USING (tier)
),
net_price AS (
  SELECT
    order_id, line_no, quantity,
    CASE WHEN quantity >= 50 THEN (price * (10000 - 300) + 5000) / 10000 ELSE price END AS price
  FROM tier_price
),
picked AS (
  SELECT policy_id, order_id, line_no, SUM(quantity) AS cartons
  FROM pick
  GROUP BY policy_id, order_id, line_no
),
shipped AS (
  SELECT s.policy_id, s.order_id, sl.line_no, SUM(sl.quantity) AS cartons
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
  GROUP BY s.policy_id, s.order_id, sl.line_no
),
invoiced AS (
  SELECT s.policy_id, s.order_id, il.line_no, SUM(il.quantity) AS cartons, SUM(il.amount) AS amount
  FROM invoice i
  JOIN invoice_line il USING (policy_id, invoice_id)
  JOIN shipment s USING (policy_id, shipment_id)
  GROUP BY s.policy_id, s.order_id, il.line_no
),
line_check AS (
  SELECT
    p.policy_id, n.quantity AS ordered,
    COALESCE(pk.cartons, 0) AS picked,
    COALESCE(s.cartons, 0) AS shipped,
    COALESCE(i.cartons, 0) AS invoiced,
    COALESCE(i.amount, 0) AS invoiced_amount,
    COALESCE(s.cartons, 0) * n.price AS expected_amount
  FROM policy p
  CROSS JOIN net_price n
  LEFT JOIN picked   pk ON pk.policy_id = p.policy_id AND pk.order_id = n.order_id AND pk.line_no = n.line_no
  LEFT JOIN shipped  s  ON s.policy_id  = p.policy_id AND s.order_id  = n.order_id AND s.line_no  = n.line_no
  LEFT JOIN invoiced i  ON i.policy_id  = p.policy_id AND i.order_id  = n.order_id AND i.line_no  = n.line_no
)
SELECT
  p.policy_id          AS policy,
  SUM(ordered)         AS ordered_cartons,
  SUM(picked)          AS picked_cartons,
  SUM(shipped)         AS shipped_cartons,
  SUM(invoiced)        AS invoiced_cartons,
  SUM(invoiced_amount) AS invoiced_amount,
  SUM(expected_amount) AS expected_amount,
  COUNT(*)             AS order_lines,
  SUM(shipped > ordered OR picked <> shipped OR invoiced <> shipped OR invoiced_amount <> expected_amount) AS lines_with_differences
FROM line_check
JOIN policy p USING (policy_id)
GROUP BY p.policy_id
ORDER BY p.sort_order;
