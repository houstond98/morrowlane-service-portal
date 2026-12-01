import { updateRequestStatus } from "../../../../lib/request-store";

const statuses = ["New", "In Progress", "Complete"];

export async function PATCH(httpRequest, { params }) {
  try {
    let body;
    try {
      body = await httpRequest.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
      }
      throw error;
    }

    if (!statuses.includes(body?.status)) {
      return Response.json({ error: "Status must be New, In Progress, or Complete." }, { status: 400 });
    }

    const { id } = await params;
    const numericId = Number(id);
    const request = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(numericId)
      ? await updateRequestStatus(numericId, body.status)
      : null;

    if (!request) {
      return Response.json({ error: "Request not found." }, { status: 404 });
    }

    return Response.json({ request }, { status: 200 });
  } catch (error) {
    console.error("Could not update request status:", error);
    return Response.json({ error: "Could not update request status." }, { status: 500 });
  }
}
