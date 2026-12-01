import { NextResponse } from "next/server";
import { fetchDatasetMetadata } from "@/lib/austin/client.server";
import { CURRENT_INTAKES, CURRENT_OUTCOMES } from "@/lib/austin/datasets";
import { publicationOf } from "@/lib/austin/status";

/**
 * When Austin last published the two current feeds.
 *
 * The header chip shows how long ago the data was refreshed. It normally reads
 * that from the page's own snapshot, but a page that was prerendered while the
 * feed could not be read carries no time at all. In that case the chip asks
 * here instead. This reads only the portal's small metadata record (cached for
 * fifteen minutes on the server), never the rows, so it is cheap and rarely
 * fails when the multi-megabyte download does.
 */

export const dynamic = "force-dynamic";

export interface FreshnessResponse {
  /** Earlier of the two feeds' `rowsUpdatedAt`, UTC ISO, or null if unknown. */
  publishedAt: string | null;
  intakesPublishedAt: string | null;
  outcomesPublishedAt: string | null;
}

export async function GET(): Promise<NextResponse<FreshnessResponse>> {
  const [intakes, outcomes] = await Promise.all([
    fetchDatasetMetadata(CURRENT_INTAKES).catch(() => ({ rowsUpdatedAt: null })),
    fetchDatasetMetadata(CURRENT_OUTCOMES).catch(() => ({ rowsUpdatedAt: null })),
  ]);

  return NextResponse.json(
    {
      publishedAt: publicationOf(intakes.rowsUpdatedAt, outcomes.rowsUpdatedAt),
      intakesPublishedAt: intakes.rowsUpdatedAt,
      outcomesPublishedAt: outcomes.rowsUpdatedAt,
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
  );
}
