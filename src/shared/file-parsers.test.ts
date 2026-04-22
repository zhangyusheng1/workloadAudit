import { parseUploadedFile } from "./file-parsers";
import mammoth from "mammoth";
import * as XLSX from "xlsx";

const { extractRawText } = vi.hoisted(() => ({
  extractRawText: vi.fn()
}));

vi.mock("mammoth", () => ({
  default: {
    extractRawText
  },
  extractRawText
}));

vi.mock("xlsx", () => ({
  read: vi.fn(),
  utils: {
    sheet_to_json: vi.fn()
  }
}));

function createFile(name: string, content: string, buffer = new ArrayBuffer(8)) {
  return {
    name,
    size: content.length || buffer.byteLength,
    text: async () => content,
    arrayBuffer: async () => buffer
  } as File;
}

describe("file parsers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses txt files as line-based items", async () => {
    const result = await parseUploadedFile(createFile("demo.txt", "第一条\n第二条"));

    expect(result).toEqual({
      text: "第一条\n第二条",
      itemCount: 2,
      sourceType: "txt"
    });
  });

  it("parses csv files into line items", async () => {
    const result = await parseUploadedFile(createFile("demo.csv", "A,B\nC,D"));

    expect(result.text).toBe("A\nB\nC\nD");
    expect(result.itemCount).toBe(4);
  });

  it("parses json arrays into line items", async () => {
    const result = await parseUploadedFile(
      createFile("demo.json", '["第一条", "第二条"]')
    );

    expect(result.text).toBe("第一条\n第二条");
    expect(result.itemCount).toBe(2);
  });

  it("parses docx files into line items", async () => {
    vi.mocked(mammoth.extractRawText).mockResolvedValue({
      value: "段落一\n段落二",
      messages: []
    });

    const result = await parseUploadedFile(createFile("demo.docx", "", new ArrayBuffer(16)));

    expect(result).toEqual({
      text: "段落一\n段落二",
      itemCount: 2,
      sourceType: "docx"
    });
  });

  it("parses xlsx files into line items", async () => {
    vi.mocked(XLSX.read).mockReturnValue({
      SheetNames: ["Sheet1"],
      Sheets: {
        Sheet1: {}
      }
    } as XLSX.WorkBook);
    vi.mocked(XLSX.utils.sheet_to_json).mockReturnValue([
      ["第一条", "第二条"],
      ["第三条"]
    ]);

    const result = await parseUploadedFile(createFile("demo.xlsx", "", new ArrayBuffer(16)));

    expect(result).toEqual({
      text: "第一条\n第二条\n第三条",
      itemCount: 3,
      sourceType: "xlsx"
    });
  });

  it("throws for unsupported file types", async () => {
    await expect(
      parseUploadedFile(createFile("demo.pdf", "ignored"))
    ).rejects.toThrow("当前仅支持 txt、md、csv、json、docx、xlsx 文件。");
  });

  it("throws when file is too large", async () => {
    const largeContent = "A".repeat(512 * 1024 + 1);

    await expect(
      parseUploadedFile(createFile("large.txt", largeContent))
    ).rejects.toThrow("文件大小不能超过 512KB。");
  });
});
