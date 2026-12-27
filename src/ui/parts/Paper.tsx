import type { ReactNode } from "react";
import type { Loaded } from "../data";

/** A handwritten value on a printed form. */
export const Hand = ({ children }: { children: ReactNode }) => <span className="hand">{children}</span>;

export const Stamp = ({ children }: { children: ReactNode }) => <strong className="stamp">{children}</strong>;

/** The exact query behind a report. */
export function ViewSql({ sql, about, named = false }: { sql: string; about: string; named?: boolean }) {
  return (
    <details className="sql">
      <summary>
        View SQL<span className={named ? undefined : "sr-only"}> for {about}</span>
      </summary>
      <pre tabIndex={0} aria-label={`SQL for ${about}`}>
        <code>{sql.trim()}</code>
      </pre>
    </details>
  );
}

/** Ten cartons in a row, filled up to the share that arrived. */
export function CartonRow({ share }: { share: number }) {
  return (
    <svg className="carton-row" viewBox="0 0 160 16" aria-hidden="true">
      {Array.from({ length: 10 }, (_, i) => {
        const filled = Math.min(1, Math.max(0, share * 10 - i));
        return (
          <g key={i} transform={`translate(${i * 16 + 1} 1)`}>
            <path d="M0 0h13v14H0z" className="carton-empty" />
            {filled > 0 && <path d={`M0 0h${(13 * filled).toFixed(1)}v14H0z`} className="carton-full" />}
            {filled === 1 && <path d="M6.5 0v5" className="carton-tape" />}
          </g>
        );
      })}
    </svg>
  );
}

/** Shows what is loaded, a waiting line, or a way to try again. */
export function Show<T>({ loaded, what, children }: { loaded: Loaded<T>; what: string; children: (value: T) => ReactNode }) {
  if (loaded.status === "ready") return children(loaded.value);
  if (loaded.status === "loading") {
    return (
      <p className="waiting" role="status">
        Counting {what}...
      </p>
    );
  }
  const tryAgain = () => {
    // This button is about to disappear, so the keyboard moves to the page around it.
    document.getElementById("content")?.focus({ preventScroll: true });
    loaded.retry();
  };
  return (
    <div className="failed" role="alert">
      <p>
        <strong>We could not count {what}.</strong> Check the connection and try again. If that does not help, the fault is on our side.
      </p>
      <button type="button" onClick={tryAgain}>
        Try again
      </button>
    </div>
  );
}
