const STATIONS = ["Sales order", "Pricing", "Allocate", "Pick", "Ship", "Invoice"];
const STEP = 150;

/** The process as cartons on a conveyor belt, with the two places where an order can get stuck. */
export function ProcessDiagram() {
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Process diagram">
      <svg
        className="process"
        viewBox="0 0 900 214"
        role="img"
        aria-label="Sales order, pricing, allocate, pick, ship, invoice. Without stock, a line waits before allocation and tries again the next day. Without picking capacity, it waits before picking and tries again the next day."
      >
        {STATIONS.map((name, i) => (
          <g key={name} transform={`translate(${i * STEP + 12} 40)`}>
            <path d="M0 0h118v62H0z" className="carton-full" />
            <path d="M59 0v16" className="carton-tape" />
            <text x="59" y="43" textAnchor="middle">
              {name}
            </text>
          </g>
        ))}
        <path d="M4 112H896" className="belt" />
        {Array.from({ length: 23 }, (_, i) => (
          <circle key={i} cx={14 + i * 39.6} cy="112" r="6" className="roller" />
        ))}
        <Wait x={2 * STEP + 71} lines={["No stock?", "Try again tomorrow."]} />
        <Wait x={3 * STEP + 71} lines={["No picker left?", "Keep the stock, wait."]} />
      </svg>
    </div>
  );
}

function Wait({ x, lines }: { x: number; lines: string[] }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M-14 36C-14 6 14 6 14 32M14 34l-7 -8M14 34l6 -9" className="loop" />
      <text y="150" textAnchor="middle" className="process-note">
        {lines.map((line, i) => (
          <tspan key={line} x="0" dy={i * 22}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}
