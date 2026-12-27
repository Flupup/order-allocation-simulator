-- Do picks, shipments and invoices agree, for every order line on every day?
-- The expected value is priced again here from the list price, separately from the invoices.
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
    order_id, line_no, quantity AS ordered,
    CASE WHEN quantity >= 50 THEN (price * (10000 - 300) + 5000) / 10000 ELSE price END AS price
  FROM tier_price
),
document AS (
  SELECT policy_id, order_id, line_no, day, quantity AS picked, 0 AS shipped, 0 AS invoiced, 0 AS amount
  FROM pick
  UNION ALL
  SELECT s.policy_id, s.order_id, sl.line_no, s.day, 0, sl.quantity, 0, 0
  FROM shipment s
  JOIN shipment_line sl USING (policy_id, shipment_id)
  UNION ALL
  SELECT i.policy_id, s.order_id, il.line_no, i.day, 0, 0, il.quantity, il.amount
  FROM invoice i
  JOIN invoice_line il USING (policy_id, invoice_id)
  JOIN shipment s USING (policy_id, shipment_id)
),
delivery AS (
  SELECT
    policy_id, order_id, line_no, day,
    SUM(picked) AS picked, SUM(shipped) AS shipped, SUM(invoiced) AS invoiced, SUM(amount) AS amount
  FROM document
  GROUP BY policy_id, order_id, line_no, day
),
checked AS (
  SELECT
    d.*,
    d.shipped * n.price AS expected_amount,
    n.price IS NULL                               -- no such order line
      OR d.picked <> d.shipped
      OR d.invoiced <> d.shipped
      OR d.amount <> d.shipped * n.price
      OR SUM(d.shipped) OVER (
           PARTITION BY d.policy_id, d.order_id, d.line_no ORDER BY d.day
         ) > n.ordered AS differs
  FROM delivery d
  LEFT JOIN net_price n USING (order_id, line_no)
)
SELECT
  p.policy_id                                    AS policy,
  (SELECT SUM(quantity) FROM sales_order_line)   AS ordered_cartons,
  COALESCE(SUM(c.picked), 0)                     AS picked_cartons,
  COALESCE(SUM(c.shipped), 0)                    AS shipped_cartons,
  COALESCE(SUM(c.invoiced), 0)                   AS invoiced_cartons,
  COALESCE(SUM(c.amount), 0)                     AS invoiced_amount,
  COALESCE(SUM(c.expected_amount), 0)            AS expected_amount,
  COUNT(c.order_id)                              AS delivery_lines,
  COALESCE(SUM(c.differs), 0)                    AS differences
FROM policy p
LEFT JOIN checked c USING (policy_id)
GROUP BY p.policy_id
ORDER BY p.sort_order;
