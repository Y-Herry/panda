import * as fs from 'fs';
import * as path from 'path';

export interface ParsedDocument {
  content: string;
  metadata: Record<string, any>;
}

/**
 * Parse a document file and extract text content.
 * Supports: PDF, DOCX, XLSX, CSV, JSON, XML, HTML, Markdown, plain text.
 */
export async function parseDocument(
  filePath: string,
  filename: string,
  mimeType?: string
): Promise<ParsedDocument> {
  const ext = path.extname(filename).toLowerCase();

  switch (ext) {
    case '.pdf':
      return parsePDF(filePath);
    case '.docx':
    case '.doc':
      return parseWord(filePath);
    case '.xlsx':
    case '.xls':
      return parseExcel(filePath);
    case '.csv':
      return parseCSV(filePath);
    case '.json':
      return parseJSON(filePath);
    case '.xml':
      return parseXML(filePath);
    case '.html':
    case '.htm':
      return parseHTML(filePath);
    case '.md':
    case '.markdown':
      return parseMarkdown(filePath);
    case '.txt':
    case '.text':
    default:
      return parsePlainText(filePath);
  }
}

async function parsePDF(filePath: string): Promise<ParsedDocument> {
  const pdfParse = (await import('pdf-parse')).default;
  const buffer = fs.readFileSync(filePath);
  const data = await pdfParse(buffer);
  return {
    content: data.text,
    metadata: {
      pages: data.numpages,
      info: data.info,
    },
  };
}

async function parseWord(filePath: string): Promise<ParsedDocument> {
  const mammoth = await import('mammoth');
  const buffer = fs.readFileSync(filePath);
  const result = await mammoth.extractRawText({ buffer });
  return {
    content: result.value,
    metadata: {
      messages: result.messages,
    },
  };
}

async function parseExcel(filePath: string): Promise<ParsedDocument> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.readFile(filePath);
  const sheets: string[] = [];

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const csv = XLSX.utils.sheet_to_csv(sheet);
    sheets.push(`## Sheet: ${sheetName}\n\n${csv}`);
  }

  return {
    content: sheets.join('\n\n'),
    metadata: {
      sheetNames: workbook.SheetNames,
    },
  };
}

async function parseCSV(filePath: string): Promise<ParsedDocument> {
  const content = fs.readFileSync(filePath, 'utf-8');
  return {
    content,
    metadata: {},
  };
}

async function parseJSON(filePath: string): Promise<ParsedDocument> {
  const content = fs.readFileSync(filePath, 'utf-8');
  try {
    const data = JSON.parse(content);
    return {
      content: typeof data === 'string' ? data : JSON.stringify(data, null, 2),
      metadata: {},
    };
  } catch {
    return { content, metadata: {} };
  }
}

async function parseXML(filePath: string): Promise<ParsedDocument> {
  const { XMLParser } = await import('fast-xml-parser');
  const content = fs.readFileSync(filePath, 'utf-8');
  const parser = new XMLParser({
    ignoreAttributes: false,
    textNodeName: '#text',
  });
  const result = parser.parse(content);
  return {
    content: JSON.stringify(result, null, 2),
    metadata: {},
  };
}

async function parseHTML(filePath: string): Promise<ParsedDocument> {
  const cheerio = await import('cheerio');
  const TurndownService = (await import('turndown')).default;
  const content = fs.readFileSync(filePath, 'utf-8');

  const $ = cheerio.load(content);
  // Remove script and style tags
  $('script, style').remove();
  const htmlContent = $.html();

  const turndown = new TurndownService();
  const markdown = turndown.turndown(htmlContent);

  return {
    content: markdown,
    metadata: {},
  };
}

async function parseMarkdown(filePath: string): Promise<ParsedDocument> {
  const content = fs.readFileSync(filePath, 'utf-8');
  return {
    content,
    metadata: {},
  };
}

async function parsePlainText(filePath: string): Promise<ParsedDocument> {
  const content = fs.readFileSync(filePath, 'utf-8');
  return {
    content,
    metadata: {},
  };
}
