import { CONDITIONS, type Condition } from "../../data/generate";
import { POLICIES, type Order, type Scenario } from "../../engine/types";
import { POLICY_NAMES } from "../../reporting/database";
import { cartons } from "../format";
import { choose, type Route } from "../route";
import { CONDITION_NAME, CONDITION_RULE, POLICY_RULE } from "../wording";

/** The clipboard on the wall: this week's situation on top, who goes first below. */
export function Clipboard({ route }: { route: Route }) {
  return (
    <form className="clipboard" onSubmit={(event) => event.preventDefault()}>
      <fieldset>
        <legend>The week</legend>
        {([...CONDITIONS].reverse()).map((condition) => (
          <label key={condition}>
            <input
              type="radio"
              name="condition"
              checked={route.condition === condition}
              onChange={() => choose(route, { condition })}
            />
            <span>
              <b>{CONDITION_NAME[condition]}</b> <small>{CONDITION_RULE[condition]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Serve first</legend>
        {POLICIES.map((policy) => (
          <label key={policy}>
            <input type="radio" name="policy" checked={route.policy === policy} onChange={() => choose(route, { policy })} />
            <span>
              <b>{POLICY_NAMES[policy]}</b> <small>{POLICY_RULE[policy]}</small>
            </span>
          </label>
        ))}
      </fieldset>
    </form>
  );
}

const ORDERED_CONDITIONS = [...CONDITIONS].reverse();

/** The same choices as one sentence, for pages about a single order. That order stays when the week or policy changes. */
export function ChoiceLine({
  route,
  scenario,
  orders,
  order,
}: {
  route: Route;
  scenario: Scenario;
  orders: Order[];
  order: Order;
}) {
  const customer = new Map(scenario.customers.map((c) => [c.id, c]));
  const days = [...new Set(orders.map((o) => o.orderDay))];
  // An order this policy never picked is not forgotten: it comes back with a policy that does pick it.
  const asked = route.order ?? order.id;
  return (
    <form className="choice-line" aria-label="What to show" onSubmit={(event) => event.preventDefault()}>
      <label className="wide">
        Order
        <select value={order.id} onChange={(event) => choose(route, { order: event.target.value })}>
          {days.map((day) => (
            <optgroup key={day} label={`Day ${day}`}>
              {orders
                .filter((o) => o.orderDay === day)
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id}, {customer.get(o.customerId)!.name}, {cartons(o.lines.reduce((sum, l) => sum + l.quantity, 0))}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
      </label>
      <label>
        in a
        <select value={route.condition} onChange={(event) => choose(route, { order: asked, condition: event.target.value as Condition })}>
          {ORDERED_CONDITIONS.map((condition) => (
            <option key={condition} value={condition}>
              {CONDITION_NAME[condition].toLowerCase()}
            </option>
          ))}
        </select>
      </label>
      <label>
        when we serve
        <select value={route.policy} onChange={(event) => choose(route, { order: asked, policy: event.target.value as Route["policy"] })}>
          {POLICIES.map((policy) => (
            <option key={policy} value={policy}>
              {POLICY_NAMES[policy].toLowerCase()}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}

/** Shown when the address asks for an order this page cannot show. */
export function OtherOrder({ asked, scenario, shown }: { asked: string | null; scenario: Scenario; shown: Order }) {
  if (asked === null || asked === shown.id) return null;
  const exists = scenario.orders.some((o) => o.id === asked);
  return (
    <p className="notice" role="status">
      {exists ? `Nothing of ${asked} was picked this week under this policy.` : `There is no order ${asked}.`} This is {shown.id} instead.
    </p>
  );
}
