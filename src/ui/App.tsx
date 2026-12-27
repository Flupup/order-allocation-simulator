import { Component, Suspense, lazy, useEffect, useRef, type ReactNode } from "react";
import Overview from "./pages/Overview";
import { hrefFor, useRoute, type Route } from "./route";

const Simulate = lazy(() => import("./pages/Simulate"));
const Warehouse = lazy(() => import("./pages/Warehouse"));
const OrderTrace = lazy(() => import("./pages/OrderTrace"));
const Method = lazy(() => import("./pages/Method"));
const DocumentPage = lazy(() => import("./pages/DocumentPage"));

const TITLE = "Order Allocation and Warehouse Simulator";
const PAGES = [
  { path: "", name: "Overview" },
  { path: "simulate", name: "Simulate" },
  { path: "warehouse", name: "Warehouse" },
  { path: "trace", name: "Order trace" },
  { path: "method", name: "Method" },
];

function Page({ route }: { route: Route }) {
  if (route.path === "") return <Overview />;
  if (route.path === "simulate") return <Simulate route={route} />;
  if (route.path === "warehouse") return <Warehouse route={route} />;
  if (route.path === "trace") return <OrderTrace route={route} />;
  if (route.path === "method") return <Method />;
  if (route.path.startsWith("documents/")) return <DocumentPage slug={route.path.slice("documents/".length)} />;
  return (
    <main className="lost">
      <h1>Nothing on this shelf</h1>
      <p>
        That page does not exist. <a href={hrefFor("")}>Go back to the overview.</a>
      </p>
    </main>
  );
}

export function App() {
  const route = useRoute();
  // Choices travel along, so the week chosen on one page is the week shown on the next.
  const choices = window.location.hash.split("?")[1];
  const section = route.path.startsWith("documents/") ? "method" : route.path;
  const content = useRef<HTMLDivElement>(null);
  const firstPage = useRef(true);

  // A new page starts at the top, and screen readers are taken to it.
  useEffect(() => {
    const name = PAGES.find((p) => p.path === section)?.name;
    document.title = name && section ? `${name} | ${TITLE}` : TITLE;
    if (!firstPage.current) {
      window.scrollTo(0, 0);
      content.current?.focus({ preventScroll: true });
    }
    firstPage.current = false;
  }, [route.path, section]);

  return (
    <>
      <a className="skip-link" href="#content" onClick={(event) => (event.preventDefault(), content.current?.focus())}>
        Skip to the content
      </a>
      <header className="masthead">
        <div>
          <a className="site-name" href={hrefFor("")}>
            {TITLE}
          </a>
          <p>Simulated data. Prices exclude tax.</p>
        </div>
        <nav aria-label="Pages">
          <ul>
          {PAGES.map(({ path, name }) => (
            <li key={path}>
              <a href={hrefFor(path) + (choices ? `?${choices}` : "")} aria-current={path === section ? "page" : undefined}>
                {name}
              </a>
            </li>
          ))}
          </ul>
        </nav>
      </header>
      <div id="content" ref={content} tabIndex={-1}>
        <Broken key={route.path}>
          <Suspense fallback={<p className="waiting">Opening the door...</p>}>
            <Page route={route} />
          </Suspense>
        </Broken>
      </div>
    </>
  );
}

/** If a page fails, say so and offer a way out instead of showing nothing. */
class Broken extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="failed" role="alert">
        <h1>Something fell off the shelf</h1>
        <p>This page could not be shown.</p>
        <button type="button" onClick={() => window.location.reload()}>
          Load it again
        </button>
      </main>
    );
  }
}
