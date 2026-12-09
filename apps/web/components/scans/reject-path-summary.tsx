import React, { type ReactNode } from "react";
import { VendorBrandLogo } from "./vendor-brand-chip";

const format = (count: number) => count.toLocaleString("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const compactMobile = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 0 });

export function ClassificationSignal({ count, review = false }: { count: number; review?: boolean }) {
  const label = review ? "review" : "non-essential";
  return <span className="inline-flex items-center gap-1">
    <span aria-hidden="true" className={`h-1.5 w-1.5 shrink-0 rounded-full ${review ? "bg-amber-500" : "bg-rose-500"}`} />
    <span title={`${format(count)} ${label}`}>
      {count >= 1000 ? <>
        <span className="xl:hidden" aria-hidden="true">{compactMobile.format(count)}</span>
        <span className="hidden xl:inline" aria-hidden="true">{compact.format(count)}</span>
        <span className="sr-only">{format(count)}</span>
      </> : count} {label}
    </span>
  </span>;
}

type ObservationFact = { label: string; value: string };

export function ConsentObservationFacts({ facts }: { facts?: readonly ObservationFact[] }) {
  if (!facts?.length) return null;
  return <dl className="flex flex-wrap gap-x-5 gap-y-2">
    {facts.map(fact => <div key={fact.label}>
      <dt className="font-medium text-slate-800">{fact.label}</dt><dd>{fact.value}</dd>
    </div>)}
  </dl>;
}

export function RejectPathSummary({ caption, count, breakdown, facts, showUnavailable = true, children }: {
  caption?: string;
  count: number | null;
  breakdown?: { nonEssential: number; review?: number };
  facts?: readonly ObservationFact[];
  showUnavailable?: boolean;
  children?: ReactNode;
}) {
  const review = breakdown?.review ?? 0;
  return <>
    {caption && <p>{caption}</p>}
    {count === null ? showUnavailable && <p>Item count unavailable for this path.</p> : <p>
      {format(count)} {count === 1 ? "item" : "items"} after Reject
      {breakdown && (breakdown.nonEssential > 0 || review > 0) && <span className="ml-2 inline-flex flex-wrap gap-x-2">
        {breakdown.nonEssential > 0 && <ClassificationSignal count={breakdown.nonEssential} />}
        {review > 0 && <ClassificationSignal count={review} review />}
      </span>}
    </p>}
    {children}
    <ConsentObservationFacts facts={facts} />
  </>;
}

type EvidenceChip = { key: string; label: string; icon?: ReactNode; detail?: string };

export function IdentifiedServiceChips({ services, sharedServices, emptyMessage }: {
  services?: readonly string[]; sharedServices?: readonly string[]; emptyMessage?: string;
}) {
  if (!services?.length && emptyMessage) return <div>
    <h5 className="font-semibold text-slate-800">Identified services</h5>
    <p className="mt-1">{emptyMessage}</p>
  </div>;
  return <ConsentEvidenceChips label="Identified services" items={services?.map(service => ({
    key: service,
    label: service,
    icon: <VendorBrandLogo label={service} bundledOnly className="mt-0.5 !h-4 !w-4" />,
    detail: sharedServices?.includes(service) ? "also seen before" : undefined,
  }))} />;
}

export function ConsentEvidenceChips({ label, items }: { label: string; items?: readonly EvidenceChip[] }) {
  if (!items?.length) return null;
  return <div>
    <h5 className="font-semibold text-slate-800">{label}</h5>
    <ul role="list" aria-label={label} className="mt-1 flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
      {items.map(item => <li key={item.key} className="flex max-w-full items-start gap-1.5 rounded-md bg-slate-100 px-2 py-0.5">
        {item.icon}
        <span className="min-w-0 break-words"><span>{item.label}</span>
          {item.detail && <span className="ml-1 text-slate-500">· {item.detail}</span>}
        </span>
      </li>)}
    </ul>
  </div>;
}
