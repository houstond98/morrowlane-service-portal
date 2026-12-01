import { exportRequestsCsv } from "../../../lib/request-store";

export async function GET() {
  try {
    const csv = await exportRequestsCsv();
    return new Response(csv, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="morrowlane-requests.csv"',
      },
    });
  } catch (error) {
    console.error("Could not export requests:", error);
    return Response.json({ error: "Could not export requests." }, { status: 500 });
  }
}
