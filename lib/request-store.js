import { randomUUID } from "node:crypto";
import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

const dataDirectory = join(process.cwd(), "data");
const seedPath = join(dataDirectory, "seed-requests.csv");
const activePath = join(dataDirectory, "requests.csv");
let pendingWrite = Promise.resolve();
const columns = [
  "created_at",
  "requester_name",
  "location",
  "description",
  "priority",
  "status",
];

function parseCsv(csv) {
  const input = csv.replace(/^\uFEFF/, "");
  // Quoted values may contain commas, line breaks, and escaped double quotes.
  const fieldPattern = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
  const rows = [];
  let row = [];

  while (fieldPattern.lastIndex < input.length || row.length > 0) {
    const offset = fieldPattern.lastIndex;
    const field = fieldPattern.exec(input);
    if (!field) {
      throw new Error(`Invalid CSV field at offset ${offset}.`);
    }

    const [, quoted, unquoted, separator] = field;
    row.push(quoted === undefined ? unquoted : quoted.replace(/""/g, '"'));

    if (separator !== ",") {
      rows.push(row);
      row = [];
    }
  }

  return rows;
}

async function readCsv() {
  try {
    return await readFile(activePath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
    return readFile(seedPath, "utf8");
  }
}

function requestsFromCsv(csv) {
  const [header, ...rows] = parseCsv(csv);
  if (header?.length !== columns.length || columns.some((column, index) => header[index] !== column)) {
    throw new Error("The request CSV has an unexpected header.");
  }

  // Keep IDs tied to file order. Appending a row preserves existing IDs.
  return rows.map((row, index) => {
    if (row.length !== columns.length || !Number.isFinite(Date.parse(row[0]))) {
      throw new Error(`Invalid request on CSV row ${index + 2}.`);
    }

    return {
      id: index + 1,
      ...Object.fromEntries(columns.map((column, columnIndex) => [column, row[columnIndex]])),
    };
  });
}

export async function listRequests() {
  const requests = requestsFromCsv(await readCsv());
  return requests.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

function serializeRow(request, rowColumns = columns) {
  return rowColumns.map((column) => {
    const value = String(request[column]);
    return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
  }).join(",");
}

function serializeCsv(requests, rowColumns = columns) {
  const rows = requests.map((request) => serializeRow(request, rowColumns));
  return [rowColumns.join(","), ...rows, ""].join("\r\n");
}

export async function exportRequestsCsv() {
  return serializeCsv(await listRequests(), ["id", ...columns]);
}

async function writeCsv(csv) {
  const temporaryPath = `${activePath}.${randomUUID()}.tmp`;

  // Publish the completed file at once so readers never see a partial row.
  try {
    await writeFile(temporaryPath, csv, {
      encoding: "utf8",
      flag: "wx",
    });
    await rename(temporaryPath, activePath);
  } catch (error) {
    await unlink(temporaryPath).catch(() => {});
    throw error;
  }
}

function queueWrite(operation) {
  // In the local server, serialize writes so each save sees the previous one.
  const write = pendingWrite.then(operation);
  pendingWrite = write.catch(() => {});
  return write;
}

export function createRequest(fields) {
  return queueWrite(async () => {
    const csv = await readCsv();
    const requests = requestsFromCsv(csv);
    const request = {
      id: requests.length + 1,
      created_at: new Date().toISOString(),
      ...fields,
      status: "New",
    };

    const separator = /[\r\n]$/.test(csv) ? "" : "\r\n";
    await writeCsv(`${csv}${separator}${serializeRow(request)}\r\n`);
    return request;
  });
}

export function updateRequestStatus(id, status) {
  return queueWrite(async () => {
    // Write in original file order to preserve the row-derived IDs.
    const requests = requestsFromCsv(await readCsv());
    const request = requests[id - 1];
    if (!request) {
      return null;
    }

    if (request.status !== status) {
      request.status = status;
      await writeCsv(serializeCsv(requests));
    }
    return request;
  });
}
