import { createRequest, listRequests } from "../../../lib/request-store";

const requiredFields = [
  ["requester_name", "Requester name"],
  ["location", "Location"],
  ["description", "Description"],
  ["priority", "Priority"],
];

function badRequest(error) {
  return Response.json({ error }, { status: 400 });
}

export async function GET() {
  try {
    const requests = await listRequests();
    return Response.json({ requests }, {
      status: 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Could not load requests:", error);
    return Response.json({ error: "Could not load requests." }, { status: 500 });
  }
}

export async function POST(httpRequest) {
  try {
    let body;
    try {
      body = await httpRequest.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        return badRequest("Request body must be valid JSON.");
      }
      throw error;
    }

    const fields = {};
    for (const [name, label] of requiredFields) {
      const value = body?.[name];
      if (typeof value !== "string" || !value.trim()) {
        return badRequest(`${label} is required and must be text.`);
      }
      fields[name] = value.trim();
    }

    if (!["Minneapolis", "Chicago", "Denver", "Austin"].includes(fields.location)) {
      return badRequest("Location must be Minneapolis, Chicago, Denver, or Austin.");
    }
    if (!["Low", "Medium", "High", "Urgent"].includes(fields.priority)) {
      return badRequest("Priority must be Low, Medium, High, or Urgent.");
    }
    if ([...fields.description].length > 500) {
      return badRequest("Description must be 500 characters or fewer.");
    }

    const request = await createRequest(fields);
    return Response.json({ request }, { status: 201 });
  } catch (error) {
    console.error("Could not save request:", error);
    return Response.json({ error: "Could not save request." }, { status: 500 });
  }
}
