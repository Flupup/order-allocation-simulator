-- Master data
CREATE TABLE product (
  product_id TEXT PRIMARY KEY,
  name       TEXT    NOT NULL,
  list_price INTEGER NOT NULL,
  unit_cost  INTEGER NOT NULL
);
CREATE TABLE customer_tier (
  tier         TEXT PRIMARY KEY,
  tier_rank    INTEGER NOT NULL,
  discount_bps INTEGER NOT NULL
);
CREATE TABLE customer (
  customer_id TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  tier        TEXT NOT NULL REFERENCES customer_tier
);
CREATE TABLE policy (
  policy_id  TEXT PRIMARY KEY,
  name       TEXT    NOT NULL,
  sort_order INTEGER NOT NULL
);
CREATE TABLE calendar (day INTEGER PRIMARY KEY);

-- Input documents, the same for every policy
CREATE TABLE stock_batch (
  batch_id    TEXT PRIMARY KEY,
  product_id  TEXT    NOT NULL REFERENCES product,
  bin_code    TEXT    NOT NULL,
  receipt_day INTEGER NOT NULL,
  quantity    INTEGER NOT NULL
);
CREATE TABLE sales_order (
  order_id      TEXT PRIMARY KEY,
  sequence      INTEGER NOT NULL UNIQUE,
  customer_id   TEXT    NOT NULL REFERENCES customer,
  order_day     INTEGER NOT NULL,
  requested_day INTEGER NOT NULL
);
CREATE TABLE sales_order_line (
  order_id   TEXT    NOT NULL REFERENCES sales_order,
  line_no    INTEGER NOT NULL,
  product_id TEXT    NOT NULL REFERENCES product,
  quantity   INTEGER NOT NULL,
  PRIMARY KEY (order_id, line_no)
);

-- Simulation results, one set per policy
CREATE TABLE allocation (
  policy_id TEXT    NOT NULL REFERENCES policy,
  day       INTEGER NOT NULL REFERENCES calendar,
  order_id  TEXT    NOT NULL,
  line_no   INTEGER NOT NULL,
  quantity  INTEGER NOT NULL,
  PRIMARY KEY (policy_id, order_id, line_no, day),
  FOREIGN KEY (order_id, line_no) REFERENCES sales_order_line
);
CREATE TABLE pick_tour (
  policy_id   TEXT    NOT NULL REFERENCES policy,
  day         INTEGER NOT NULL REFERENCES calendar,
  order_id    TEXT    NOT NULL REFERENCES sales_order,
  tour_no     INTEGER NOT NULL,
  baseline_m  INTEGER NOT NULL,
  optimised_m INTEGER NOT NULL,
  PRIMARY KEY (policy_id, order_id, day, tour_no)
);
CREATE TABLE pick (
  policy_id TEXT    NOT NULL,
  day       INTEGER NOT NULL,
  order_id  TEXT    NOT NULL,
  line_no   INTEGER NOT NULL,
  batch_id  TEXT    NOT NULL REFERENCES stock_batch,
  tour_no   INTEGER NOT NULL,
  quantity  INTEGER NOT NULL,
  PRIMARY KEY (policy_id, order_id, line_no, day, batch_id),
  FOREIGN KEY (order_id, line_no) REFERENCES sales_order_line,
  FOREIGN KEY (policy_id, order_id, day, tour_no) REFERENCES pick_tour
);
CREATE TABLE shipment (
  policy_id   TEXT    NOT NULL REFERENCES policy,
  shipment_id TEXT    NOT NULL,
  day         INTEGER NOT NULL REFERENCES calendar,
  order_id    TEXT    NOT NULL REFERENCES sales_order,
  PRIMARY KEY (policy_id, shipment_id)
);
CREATE TABLE shipment_line (
  policy_id   TEXT    NOT NULL,
  shipment_id TEXT    NOT NULL,
  line_no     INTEGER NOT NULL,
  quantity    INTEGER NOT NULL,
  PRIMARY KEY (policy_id, shipment_id, line_no),
  FOREIGN KEY (policy_id, shipment_id) REFERENCES shipment
);
CREATE TABLE invoice (
  policy_id   TEXT    NOT NULL REFERENCES policy,
  invoice_id  TEXT    NOT NULL,
  shipment_id TEXT    NOT NULL,
  day         INTEGER NOT NULL REFERENCES calendar,
  PRIMARY KEY (policy_id, invoice_id),
  FOREIGN KEY (policy_id, shipment_id) REFERENCES shipment
);
CREATE TABLE invoice_line (
  policy_id      TEXT    NOT NULL,
  invoice_id     TEXT    NOT NULL,
  line_no        INTEGER NOT NULL,
  quantity       INTEGER NOT NULL,
  net_unit_price INTEGER NOT NULL,
  amount         INTEGER NOT NULL,
  PRIMARY KEY (policy_id, invoice_id, line_no),
  FOREIGN KEY (policy_id, invoice_id) REFERENCES invoice
);
