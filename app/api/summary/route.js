import { listRequests } from "../../../lib/request-store";

function utcYearMonth(timestamp) {
  return new Date(timestamp).toISOString().slice(0, 7);
}

export async function GET() {
  try {
    const requests = await listRequests();
    const newest = requests[0];
    const newestMonth = newest ? utcYearMonth(newest.created_at) : null;
    const summary = {
      open_requests: 0,
      urgent_open: 0,
      completed_this_month: 0,
    };

    for (const request of requests) {
      if (request.status === "Complete") {
        if (utcYearMonth(request.created_at) === newestMonth) {
          summary.completed_this_month += 1;
        }
        continue;
      }

      summary.open_requests += 1;
      if (request.priority === "Urgent") {
        summary.urgent_open += 1;
      }
    }

    return Response.json(summary, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load the request summary:", error);
    return Response.json({ error: "Could not load the request summary." }, { status: 500 });
  }
}
