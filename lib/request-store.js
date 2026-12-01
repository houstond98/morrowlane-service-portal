import { getSupabaseClient } from "./supabase-server";

const columns = [
  "id",
  "created_at",
  "requester_name",
  "location",
  "description",
  "priority",
  "status",
];
const selection = columns.join(",");
const pageSize = 500;

function checkDatabaseResult(operation, error, status) {
  if (!error) return;

  // Supabase error details can contain request data or connection details.
  const code = /^[A-Z0-9_]{1,24}$/.test(error.code ?? "") ? error.code : "unknown";
  const httpStatus = Number.isInteger(status) ? status : "unknown";
  throw new Error(`Supabase ${operation} failed (HTTP ${httpStatus}, code ${code}).`);
}

function normalizeRequest(row) {
  const id = Number(row.id);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new Error("Supabase returned a request ID outside the API's numeric range.");
  }
  return { ...row, id, created_at: new Date(row.created_at).toISOString() };
}

export async function listRequests() {
  const db = getSupabaseClient();
  const requests = [];
  let cursor;

  for (;;) {
    let query = db.from("requests")
      .select(selection)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(pageSize);

    if (cursor) {
      // Keep the original timestamp precision for the database cursor.
      query = query.or(
        `created_at.lt.${cursor.created_at},and(created_at.eq.${cursor.created_at},id.lt.${cursor.id})`,
      );
    }

    const { data, error, status } = await query;
    checkDatabaseResult("list requests", error, status);
    // A project may cap a page below pageSize. Only an empty page ends the scan.
    if (data.length === 0) return requests;

    requests.push(...data.map(normalizeRequest));
    cursor = data[data.length - 1];
  }
}

export async function createRequest({ requester_name, location, description, priority }) {
  const { data, error, status } = await getSupabaseClient()
    .from("requests")
    .insert({ requester_name, location, description, priority })
    .select(selection)
    .single();

  checkDatabaseResult("create request", error, status);
  return normalizeRequest(data);
}

export async function updateRequestStatus(id, newStatus) {
  const { data, error, status } = await getSupabaseClient()
    .from("requests")
    .update({ status: newStatus })
    .eq("id", id)
    .select(selection)
    .maybeSingle();

  checkDatabaseResult("update request status", error, status);
  return data ? normalizeRequest(data) : null;
}

function serializeRow(request) {
  return columns.map((column) => {
    const value = String(request[column]);
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",");
}

export async function exportRequestsCsv() {
  const requests = await listRequests();
  return [selection, ...requests.map(serializeRow), ""].join("\r\n");
}
