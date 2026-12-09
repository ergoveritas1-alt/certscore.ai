import React from "react";
import { getGdprEprivacyPostureTone } from "../../lib/scans/regulatory-coverage-score";

export function ReportScoreDoughnut({ score, size = "small", label, ...attributes }: {
  score: number;
  size?: "small" | "medium";
  label?: string;
  "data-posture-preview-score"?: boolean;
}) {
  const medium = size === "medium";
  const { ringColor } = getGdprEprivacyPostureTone(score);

  return <span aria-hidden={label ? undefined : true} role={label ? "img" : undefined} aria-label={label}
    title={`${score}/100`} {...attributes}
    className={`inline-flex shrink-0 items-center justify-center rounded-full ${medium ? "size-8 p-[3px]" : "size-6 p-[2px]"}`}
    style={{ background: `conic-gradient(${ringColor} ${score}%, #e4e4e7 ${score}%)` }}>
    <span className={`inline-flex h-full w-full items-center justify-center rounded-full bg-white font-semibold leading-none tabular-nums text-zinc-700 ${medium ? "text-xs" : "text-[10px]"}`}>{score}</span>
  </span>;
}
