import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import { readWorkbook } from './excel';

describe('readWorkbook', () => {
  it('omits empty leading columns without shifting recognized data', async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      [null, 'PLACA', 'ENTREGA'],
      [null, 'ABC1D23', '15/11/2026'],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Planilha1');
    const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const file = new File([bytes], 'leading-blank.xlsx');

    const result = await readWorkbook(file);
    expect(result.headers).toEqual(['PLACA', 'ENTREGA']);
    expect(result.rows).toEqual([{ PLACA: 'ABC1D23', ENTREGA: '15/11/2026' }]);
  });

  it('detects a non-first-row header and removes exact duplicate records', async () => {
    const workbook = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([
      ['Relatório operacional', null, null],
      ['PLACA', 'ENTREGA', 'SITUAÇÃO'],
      ['ABC1D23', '15/11/2026', 'ENTREGUE'],
      ['ABC1D23', '15/11/2026', 'ENTREGUE'],
      [null, null, null],
      ['DEF4G56', null, 'PENDENTE'],
    ]);
    XLSX.utils.book_append_sheet(workbook, sheet, 'Planilha1');
    const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const file = new File([bytes], 'fixture.xlsx');

    const result = await readWorkbook(file);
    expect(result.headers).toEqual(['PLACA', 'ENTREGA', 'SITUAÇÃO']);
    expect(result.rows).toHaveLength(2);
    expect(result.duplicateCount).toBe(1);
  });
});
