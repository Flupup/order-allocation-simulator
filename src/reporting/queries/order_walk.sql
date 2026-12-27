-- Every pick tour of one order, next to the total for the whole week under the same policy.
WITH week AS (
  SELECT policy_id, SUM(baseline_m) AS baseline_m, SUM(optimised_m) AS optimised_m
  FROM pick_tour
  GROUP BY policy_id
)
SELECT
  t.day,
  t.tour_no,
  t.baseline_m                                       AS baseline_distance,
  t.optimised_m                                      AS optimised_distance,
  1.0 * (t.baseline_m - t.optimised_m) / t.baseline_m AS distance_saved,
  w.baseline_m                                       AS week_baseline_distance,
  w.optimised_m                                      AS week_optimised_distance,
  1.0 * (w.baseline_m - w.optimised_m) / w.baseline_m AS week_distance_saved
FROM pick_tour t
JOIN week w USING (policy_id)
WHERE t.policy_id = $policy AND t.order_id = $order
ORDER BY t.day, t.tour_no;
