-- One order under one policy, day by day: reserved, picked, delivered, invoiced, and what is still open.
WITH reserved AS (
  SELECT day, line_no, quantity
  FROM allocation
  WHERE policy_id = $policy AND order_id = $order
),
picked AS (
  SELECT pk.day, pk.line_no, SUM(pk.quantity) AS quantity, GROUP_CONCAT(b.bin_code || ': ' || pk.quantity, ', ') AS bins
  FROM pick pk
  JOIN stock_batch b USING (batch_id)
  WHERE pk.policy_id = $policy AND pk.order_id = $order
  GROUP BY pk.day, pk.line_no
),
delivered AS (
  SELECT s.day, sl.line_no, s.shipment_id, sl.quantity
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
  WHERE s.policy_id = $policy AND s.order_id = $order
),
invoiced AS (
  SELECT i.day, il.line_no, i.invoice_id, il.quantity, il.net_unit_price, il.amount
  FROM invoice i
  JOIN invoice_line il USING (policy_id, invoice_id)
  JOIN shipment s USING (policy_id, shipment_id)
  WHERE i.policy_id = $policy AND s.order_id = $order
)
SELECT
  c.day,
  l.line_no,
  p.name                       AS product_name,
  l.quantity                   AS ordered_cartons,
  COALESCE(r.quantity, 0)      AS reserved_cartons,
  COALESCE(pk.quantity, 0)     AS picked_cartons,
  pk.bins                      AS picked_from,
  d.shipment_id,
  COALESCE(d.quantity, 0)      AS shipped_cartons,
  i.invoice_id,
  COALESCE(i.quantity, 0)      AS invoiced_cartons,
  i.net_unit_price,
  COALESCE(i.amount, 0)        AS amount,
  l.quantity - SUM(COALESCE(r.quantity, 0)) OVER so_far                             AS waiting_for_stock,
  SUM(COALESCE(r.quantity, 0) - COALESCE(d.quantity, 0)) OVER so_far                AS waiting_for_picking
FROM sales_order o
JOIN sales_order_line l USING (order_id)
JOIN product p USING (product_id)
JOIN calendar c ON c.day >= o.order_day
LEFT JOIN reserved  r  ON r.day  = c.day AND r.line_no  = l.line_no
LEFT JOIN picked    pk ON pk.day = c.day AND pk.line_no = l.line_no
LEFT JOIN delivered d  ON d.day  = c.day AND d.line_no  = l.line_no
LEFT JOIN invoiced  i  ON i.day  = c.day AND i.line_no  = l.line_no
WHERE o.order_id = $order
WINDOW so_far AS (PARTITION BY l.line_no ORDER BY c.day)
ORDER BY c.day, l.line_no;
