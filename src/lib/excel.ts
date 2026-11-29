import type { DataRow, WorkbookData } from '../types';

const RECOGNIZED_HEADERS = [
  'PLACA',
  'VEICULO',
  'TERCEIRO/ASSOCIADO',
  'UF',
  'CIDADE',
  'ATENDENTE',
  'RESULTADO DA ANALISE',
  'ORCAMENTISTA',
  'COTA PAGA',
  'OFICINA',
  'ENTREGA',
  'SITUACAO',
  'OBSERVACOES',
  'NOME DO ASSOCIADO',
  'TIPO DE VEICULO',
  'REGULACAO DO REPARO',
  'ACORDO',
  'PERDA TOTAL',
  'PT',
];

export function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleUpperCase('pt-BR')
    .replace(/[\s_-]+/g, ' ')
    .trim();
}

function isBlankRow(row: unknown[]): boolean {
  return row.every((cell) => cell === null || cell === undefined || String(cell).trim() === '');
}

function headerScore(row: unknown[]): number {
  const normalized = row.map(normalizeHeader).filter(Boolean);
  const unique = new Set(normalized);
  const recognized = normalized.filter((cell) => RECOGNIZED_HEADERS.includes(cell)).length;
  return unique.size + recognized * 3;
}

function createHeaders(row: unknown[], columnIndexes: number[]): string[] {
  const seen = new Map<string, number>();
  return columnIndexes.map((index) => {
    const cell = row[index];
    const name = String(cell ?? '').trim() || `Coluna ${index + 1}`;
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    return count === 1 ? name : `${name} (${count})`;
  });
}

function stableCell(value: unknown): string {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString();
  if (value === null || value === undefined) return '';
  return String(value).trim().normalize('NFC').replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
}

export async function readWorkbook(file: File): Promise<WorkbookData> {
  const extension = file.name.toLocaleLowerCase('pt-BR').split('.').pop();
  if (extension !== 'xlsx' && extension !== 'xls') {
    throw new Error('Selecione um arquivo Excel nos formatos .xlsx ou .xls.');
  }

  const XLSX = await import('xlsx');
  const workbook = XLSX.read(await file.arrayBuffer(), {
    type: 'array',
    cellDates: true,
    dense: false,
  });
  const sheetName = workbook.SheetNames.find((name) => {
    const sheet = workbook.Sheets[name];
    return sheet && Object.keys(sheet).some((key) => !key.startsWith('!'));
  });
  if (!sheetName) throw new Error('O arquivo não contém uma planilha com dados.');

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  });
  const candidates = matrix.slice(0, 30).map((row, index) => ({
    index,
    row,
    score: headerScore(row),
  }));
  const header = candidates
    .filter(({ row }) => row.filter((value) => String(value ?? '').trim()).length >= 2)
    .sort((a, b) => b.score - a.score || a.index - b.index)[0];
  if (!header) throw new Error('Não foi possível identificar uma linha de cabeçalho com pelo menos duas colunas.');

  const dataRows = matrix.slice(header.index + 1);
  const columnIndexes = header.row.map((_, index) => index).filter((index) => {
    const hasHeader = String(header.row[index] ?? '').trim() !== '';
    const hasData = dataRows.some((row) => String(row[index] ?? '').trim() !== '');
    return hasHeader || hasData;
  });
  const headers = createHeaders(header.row, columnIndexes);
  const rows: DataRow[] = [];
  const signatures = new Set<string>();
  let duplicateCount = 0;
  for (const cells of dataRows) {
    if (isBlankRow(cells)) continue;
    const record = Object.fromEntries(headers.map((name, index) => [name, cells[columnIndexes[index]] ?? null]));
    const signature = headers.map((name) => stableCell(record[name])).join('\u001f');
    if (signatures.has(signature)) {
      duplicateCount += 1;
      continue;
    }
    signatures.add(signature);
    rows.push(record);
  }
  if (rows.length === 0) throw new Error('A planilha não contém registros abaixo do cabeçalho identificado.');

  return { fileName: file.name, headers, rows, duplicateCount };
}
