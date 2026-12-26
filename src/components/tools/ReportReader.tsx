import type { Result, Tool } from "@/lib/tools";
import styles from "./ReportReader.module.css";

type Props = {
  tool: Tool;
  result: Result;
  fields: { label: string; value: string }[];
};

function Breakdown({ rows }: { rows: Props["fields"] }) {
  return (
    <dl className={styles.rows}>
      {rows.map(({ label, value }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ReportReader({ tool, result, fields }: Props) {
  return (
    <article className={styles.paper} data-report-reader="" aria-label={tool.title}>
      <header className={styles.masthead}>
        <span>figures</span>
        Your report
      </header>

      <h2>{tool.title}</h2>
      <div className={styles.headline}>
        <div>
          <p>{result.label}</p>
          <strong>{result.value}</strong>
        </div>
        <p>{result.summary}</p>
      </div>

      <section className={styles.metrics}>
        <h3>{result.series?.length ? "Month-end balances" : "How it breaks down"}</h3>
        <Breakdown rows={result.metrics} />
      </section>

      <div className={styles.plan}>
        <section>
          <h3>Your next steps</h3>
          <ol role="list">
            {result.actions.map((action, index) => (
              <li key={action}>
                <span aria-hidden="true">{index + 1}</span>
                {action}
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h3>Questions to consider</h3>
          <ul role="list">
            {result.questions.map(question => <li key={question}>{question}</li>)}
          </ul>
        </section>
      </div>

      <section className={styles.assumptions}>
        <h3>Inputs and assumptions</h3>
        <Breakdown rows={fields} />
        <p>{tool.note}</p>
      </section>
    </article>
  );
}
