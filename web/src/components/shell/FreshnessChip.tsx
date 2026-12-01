"use client";

import { useEffect, useState } from "react";
import { formatInstant, formatRelativeAge, formatShortAge } from "@/lib/format";
import { STATUS } from "@/lib/content";
import { toUtcMs } from "@/lib/austin/time";
import { dataAsOf, modeForPublication, type DataStatus } from "@/lib/austin/status";
import type { FreshnessResponse } from "@/app/api/freshness/route";
import { StatusIcon, type StatusTone } from "@/components/ui/Status";

/**
 * The data-status chip.
 *
 * This replaced a boolean called `usingFallback` that was hardcoded to true,
 * so the header permanently announced "Showing sample data" while the page
 * behind it presented a three-year-old fixture as the current shelter. The
 * mode below has no value that lets stale or synthetic data wear the live
 * label, and the chip is the one element in the product that pulses: it is
 * reserved for the case where the feed is running late.
 *
 * The time it shows is the publisher's last write when Austin reported one,
 * otherwise the newest row stamp, both read on Austin's clock with the zone
 * named. A new request from this site does not count as a new publication.
 * The age is computed on the client so it keeps counting after the page was
 * served. In the header it is drawn in its short form ("12 min ago") inside
 * the pill, so the chip reads as a clock that is running rather than a badge.
 *
 * The chip always shows when the data was last refreshed; it never says the
 * data is unavailable. If this page's snapshot could not read the rows (a
 * page prerendered during an outage, say), the feed's last publication is
 * still known: the server status carries the portal's metadata time, and if
 * even that is missing the chip asks /api/freshness, and failing that uses
 * the last time this browser saw. The label then follows that time's age,
 * exactly as it would for a snapshot that succeeded. Whether the page's own
 * records loaded is the page's business, not the header's.
 */

type ChipMode = "live" | "delayed" | "historical_demo" | "unknown";

const TONE_BY_MODE: Record<ChipMode, StatusTone> = {
  live: "good",
  delayed: "warning",
  historical_demo: "serious",
  unknown: "warning",
};

const LABEL_BY_MODE: Record<ChipMode, string> = {
  live: STATUS.liveLabel,
  delayed: STATUS.delayedLabel,
  historical_demo: STATUS.historicalLabel,
  unknown: STATUS.feedLabel,
};

/** The last publication time this browser has seen, for the rare page that has none. */
const LAST_KNOWN_KEY = "secondchance:last-published";

function recallPublished(): string | null {
  try {
    return window.localStorage.getItem(LAST_KNOWN_KEY);
  } catch {
    return null;
  }
}

function rememberPublished(iso: string): void {
  try {
    const known = toUtcMs(recallPublished());
    const next = toUtcMs(iso);
    if (next !== null && (known === null || next > known)) {
      window.localStorage.setItem(LAST_KNOWN_KEY, iso);
    }
  } catch {
    // Storage blocked: the chip still works from the page's own status.
  }
}

interface Stamp {
  time: string;
  age: string;
  short: string;
  hours: number | null;
}

export function FreshnessChip({
  status,
  onOpenDetails,
  compact = false,
  showAge = true,
  onBand = false,
  shortAge = false,
}: {
  status: DataStatus;
  onOpenDetails?: () => void;
  /** Icon and short label only, for narrow headers. */
  compact?: boolean;
  /** Show "· last published …" after the label. Off where the header needs
   *  the room; the age then stays in the tooltip and screen-reader text. */
  showAge?: boolean;
  /** Drawn on the navy band. */
  onBand?: boolean;
  /** Show the age in its short form ("12 min ago"), even when compact. */
  shortAge?: boolean;
}) {
  const own = dataAsOf(status);
  const [fallback, setFallback] = useState<string | null>(null);
  const [stamp, setStamp] = useState<Stamp | null>(null);

  // Find a publication time when this page's snapshot has none.
  useEffect(() => {
    if (status.mode === "historical_demo") return;
    if (own) {
      rememberPublished(own);
      return;
    }
    let cancelled = false;
    const recalled = recallPublished();
    if (recalled) setFallback(recalled);
    fetch("/api/freshness", { cache: "no-store" })
      .then((response) => (response.ok ? (response.json() as Promise<FreshnessResponse>) : null))
      .then((body) => {
        if (cancelled || !body?.publishedAt) return;
        setFallback(body.publishedAt);
        rememberPublished(body.publishedAt);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [own, status.mode]);

  const iso = status.mode === "historical_demo" ? own : (own ?? fallback);

  useEffect(() => {
    if (!iso) {
      setStamp(null);
      return;
    }
    const compute = () => {
      const ms = toUtcMs(iso);
      const hours = ms === null ? null : Math.max(0, (Date.now() - ms) / 3_600_000);
      setStamp({
        time: formatInstant(iso),
        age: hours === null ? "" : formatRelativeAge(hours),
        short: formatShortAge(hours),
        hours,
      });
    };
    compute();
    const timer = window.setInterval(compute, 30_000);
    return () => window.clearInterval(timer);
  }, [iso]);

  // A snapshot that could not read the rows still has a refresh time; the
  // chip describes that time, using the server's age until the client's own
  // clock takes over so the first paint already carries the right label.
  let mode: ChipMode;
  if (status.mode !== "unavailable") {
    mode = status.mode;
  } else {
    const hours = stamp?.hours ?? status.publisherAgeHours;
    mode = hours === null || hours === undefined ? "unknown" : modeForPublication(hours);
  }

  const tone = TONE_BY_MODE[mode];
  const label = LABEL_BY_MODE[mode];
  const pulse = mode === "delayed";
  const problem = status.mode === "unavailable" ? null : status.problem;

  const detail =
    stamp === null
      ? ""
      : mode === "live"
        ? ` · published ${stamp.age}`
        : mode === "delayed"
          ? ` · last published ${stamp.age}`
          : mode === "historical_demo"
            ? ` · data from ${stamp.time}`
            : "";

  // The short age is only meaningful for a feed that is publishing.
  const short = shortAge && stamp && (mode === "live" || mode === "delayed") ? stamp.short : "";
  const longAgeDrawn = !shortAge && !compact && showAge;

  // When the full age is not drawn, it moves into the tooltip rather than vanishing.
  const tooltip = [longAgeDrawn ? null : `${label}${detail}`, problem].filter(Boolean).join(". ");

  const content = (
    <>
      <StatusIcon tone={tone} size={14} label={`Data status: ${label}`} />
      <span className={compact ? "sr-only sm:not-sr-only" : ""}>
        {label}
        {longAgeDrawn ? detail : ""}
        {short ? <span aria-hidden="true">{" ·"}</span> : null}
      </span>
      {short ? (
        <span className="tabular" aria-hidden="true" style={{ color: onBand ? "var(--brand-band-ink-muted)" : "var(--ink-muted)" }}>
          {short}
        </span>
      ) : null}
      {stamp ? <span className="sr-only">{` Published ${stamp.time}.`}</span> : null}
      {problem ? <span className="sr-only">{` ${problem}`}</span> : null}
    </>
  );

  const className = `t-caption inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-full)] border px-3 ${
    pulse ? "freshness-pulse" : ""
  }`;

  const style = onBand
    ? ({
        background: "rgba(255,255,255,0.06)",
        borderColor: "var(--brand-band-hairline)",
        color: "var(--brand-band-ink)",
      } as const)
    : ({
        background: "var(--surface-sunken)",
        borderColor: "var(--border-hairline)",
        color: "var(--ink-secondary)",
      } as const);

  if (!onOpenDetails) {
    return (
      <span className={className} style={style} title={tooltip || undefined}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenDetails}
      className={`${className} text-left`}
      style={style}
      title={tooltip || "Where this data comes from"}
      aria-haspopup="dialog"
    >
      {content}
    </button>
  );
}

export default FreshnessChip;
