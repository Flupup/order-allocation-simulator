import businessRequirements from "../../../docs/business-requirements.md?raw";
import decisions from "../../../docs/decisions.md?raw";
import processFlow from "../../../docs/process-flow.md?raw";
import results from "../../../docs/results.md?raw";

export const DOCUMENTS = [
  { slug: "decisions", title: "Business decisions", about: "Five rules, why they were chosen, and what the alternative was.", text: decisions },
  { slug: "business-requirements", title: "Business requirements", about: "The problem, the scope and 25 numbered requirements.", text: businessRequirements },
  { slug: "process-flow", title: "Process flow", about: "Each step with its input, output and exception.", text: processFlow },
  { slug: "results", title: "Results", about: "The findings, and how they hold up over 20 other weeks.", text: results },
];
