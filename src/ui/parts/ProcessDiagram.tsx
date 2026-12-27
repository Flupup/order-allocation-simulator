const STATIONS = ["Sales order", "Pricing", "Receive", "Allocate", "Pick", "Ship", "Invoice"];
const WAITS: Record<string, string[]> = {
  Allocate: ["No stock?", "Try again tomorrow."],
  Pick: ["No picker left?", "Keep the stock, wait."],
};
const LABEL =
  "Sales order, pricing, receive stock, allocate, pick, ship, invoice. Without stock, a line waits before allocation and tries again the next day. Without picking capacity, it waits before picking and tries again the next day.";

/** The process as cartons on a conveyor belt, with the two places where an order can get stuck. On a phone the belt runs down. */
export function ProcessDiagram() {
  return (
    <div className="process">
      <Belt />
      <Chute />
    </div>
  );
}

function Belt() {
  const step = 129;
  // The two notes stand side by side, so each leans away from the other.
  const lean: Record<string, number> = { Allocate: -28, Pick: 28 };
  return (
    <svg className="chart-wide" viewBox="0 0 900 190" role="img" aria-label={LABEL}>
      {STATIONS.map((name, i) => (
        <g key={name} transform={`translate(${i * step + 10} 40)`}>
          <Station name={name} />
          {WAITS[name] && (
            <>
              <path d="M37 -4C37 -34 65 -34 65 -8M65 -6l-7 -8M65 -6l6 -9" className="loop" />
              <Note lines={WAITS[name]} x={51 + lean[name]!} y={108} anchor="middle" />
            </>
          )}
        </g>
      ))}
      <path d="M4 112H896" className="belt" />
      {Array.from({ length: 23 }, (_, i) => (
        <circle key={i} cx={14 + i * 39.6} cy="112" r="6" className="roller" />
      ))}
    </svg>
  );
}

function Chute() {
  const step = 82;
  return (
    <svg className="chart-narrow" viewBox={`0 0 330 ${STATIONS.length * step - 14}`} role="img" aria-label={LABEL}>
      <path d={`M53 10V${STATIONS.length * step - 30}`} className="belt" />
      {STATIONS.map((name, i) => (
        <g key={name} transform={`translate(2 ${i * step + 3})`}>
          <Station name={name} />
          {WAITS[name] && (
            <>
              <path d="M108 14C142 14 142 46 114 46M112 46l9 -6M112 46l9 6" className="loop" />
              <Note lines={WAITS[name]} x={148} y={27} anchor="start" />
            </>
          )}
        </g>
      ))}
    </svg>
  );
}

function Station({ name }: { name: string }) {
  return (
    <>
      <path d="M0 0h102v62H0z" className="carton-full" />
      <path d="M51 0v16" className="carton-tape" />
      <text x="51" y="43" textAnchor="middle">
        {name}
      </text>
    </>
  );
}

function Note({ lines, x, y, anchor }: { lines: string[]; x: number; y: number; anchor: "start" | "middle" }) {
  return (
    <text y={y} textAnchor={anchor} className="process-note">
      {lines.map((line, i) => (
        <tspan key={line} x={x} dy={i * 22}>
          {line}
        </tspan>
      ))}
    </text>
  );
}
