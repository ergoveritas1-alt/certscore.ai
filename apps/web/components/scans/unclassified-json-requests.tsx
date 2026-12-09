export function UnclassifiedJsonRequests({ observations, when }: {
  observations: { unclassifiedJsonRequests?: number; unclassifiedJsonResources?: string[] }[];
  when: string;
}) {
  const total = observations.reduce((sum, row) => sum + (row.unclassifiedJsonRequests ?? 0), 0);
  if (!total) return null;
  const names = new Map<string, number>();
  for (const row of observations) {
    for (const name of row.unclassifiedJsonResources ?? []) names.set(name, (names.get(name) ?? 0) + 1);
  }
  return <div><p>{total} first-party JSON {total === 1 ? "request had" : "requests had"} an unverified purpose {when}.</p>
    {names.size > 0 && <ul>{[...names].map(([name, count]) =>
      <li key={name}><code>{name}</code> · {count} {count === 1 ? "request" : "requests"}</li>)}</ul>}
  </div>;
}
