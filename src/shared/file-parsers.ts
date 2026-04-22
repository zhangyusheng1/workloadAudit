export type ParsedUpload = {
  text: string;
  itemCount: number;
  sourceType: string;
};

export const maxUploadSize = 512 * 1024;

function splitLines(text: string) {
  return text
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function toParsedUpload(lines: string[], sourceType: string): ParsedUpload {
  return {
    text: lines.join("\n"),
    itemCount: lines.length,
    sourceType
  };
}

function parseCsv(text: string): ParsedUpload {
  const rows = splitLines(text);
  const cells = rows.flatMap((row) =>
    row
      .split(",")
      .map((cell) => cell.trim())
      .filter(Boolean)
  );

  return toParsedUpload(cells, "csv");
}

function parseJson(text: string): ParsedUpload {
  const payload = JSON.parse(text);

  if (Array.isArray(payload)) {
    const lines = payload
      .flatMap((item) =>
        typeof item === "string"
          ? [item]
          : Object.values(item).filter((value) => typeof value === "string")
      )
      .map((item) => String(item).trim())
      .filter(Boolean);

    return toParsedUpload(lines, "json");
  }

  const values = Object.values(payload)
    .filter((value) => typeof value === "string")
    .map((value) => String(value).trim())
    .filter(Boolean);

  return toParsedUpload(values, "json");
}

async function parseDocx(file: File): Promise<ParsedUpload> {
  const mammoth = await import("mammoth");
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  return toParsedUpload(splitLines(result.value), "docx");
}

async function parseXlsx(file: File): Promise<ParsedUpload> {
  const XLSX = await import("xlsx");
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: "array" });
  const lines = workbook.SheetNames.flatMap((sheetName) => {
    const worksheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(worksheet, {
      header: 1,
      blankrows: false
    });

    return rows.flatMap((row) =>
      row
        .map((cell) => String(cell ?? "").trim())
        .filter(Boolean)
    );
  });

  return toParsedUpload(lines, "xlsx");
}

export async function parseUploadedFile(file: File | null): Promise<ParsedUpload> {
  if (!file) {
    return {
      text: "",
      itemCount: 0,
      sourceType: "empty"
    };
  }

  if ("size" in file && typeof file.size === "number" && file.size > maxUploadSize) {
    throw new Error("文件大小不能超过 512KB。");
  }

  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

  if (["txt", "md"].includes(extension)) {
    const text = await file.text();
    return toParsedUpload(splitLines(text), extension);
  }

  if (extension === "csv") {
    return parseCsv(await file.text());
  }

  if (extension === "json") {
    return parseJson(await file.text());
  }

  if (extension === "docx") {
    return parseDocx(file);
  }

  if (extension === "xlsx") {
    return parseXlsx(file);
  }

  throw new Error("当前仅支持 txt、md、csv、json、docx、xlsx 文件。");
}
