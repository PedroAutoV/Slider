import { describe, expect, it } from 'vitest';
import { calculateMetrics, parseExcelDate } from './metrics';
import type { AppSettings, WorkbookData } from '../types';

const workbook: WorkbookData = {
  fileName: 'fixture-test.xlsx',
  headers: ['ENTREGA', 'UF', 'RESPONSÁVEL', 'ACORDO?', 'SITUAÇÃO PT', 'PLACA', 'TIPO DE VEÍCULO'],
  duplicateCount: 0,
  rows: [
    { ENTREGA: new Date(2026, 9, 3), UF: 'SP', RESPONSÁVEL: 'Ana', 'ACORDO?': 'Sim', 'SITUAÇÃO PT': 'Não', PLACA: 'ABC1D23', 'TIPO DE VEÍCULO': 'Passeio' },
    { ENTREGA: '04/10/2026', UF: 'RJ', RESPONSÁVEL: 'Bia', 'ACORDO?': 'Não', 'SITUAÇÃO PT': 'Sim', PLACA: 'DEF4G56', 'TIPO DE VEÍCULO': 'Moto' },
    { ENTREGA: '31/09/2026', UF: 'SP', RESPONSÁVEL: 'Ana', 'ACORDO?': 'Sim', 'SITUAÇÃO PT': 'Não', PLACA: 'GHI7J89', 'TIPO DE VEÍCULO': 'Passeio' },
    { ENTREGA: '02/11/2026', UF: 'MG', RESPONSÁVEL: 'Ana', 'ACORDO?': 'Sim', 'SITUAÇÃO PT': 'Sim', PLACA: 'JKL0M12', 'TIPO DE VEÍCULO': 'Utilitário' },
  ],
};

const settings: AppSettings = {
  month: 10,
  year: 2026,
  mapping: {
    deliveryOwner: 'RESPONSÁVEL',
    agreementOwner: 'RESPONSÁVEL',
    agreementFlag: 'ACORDO?',
    ptFlag: 'SITUAÇÃO PT',
    deliveryFlag: '',
    deliveryDate: 'ENTREGA',
    uf: 'UF',
    vehicleType: 'TIPO DE VEÍCULO',
    plate: 'PLACA',
  },
  deliveryValues: '',
  agreementValues: 'Sim',
  ptValues: 'Sim',
};

describe('parseExcelDate', () => {
  it('interpreta formatos brasileiros e rejeita datas impossíveis', () => {
    expect(parseExcelDate('04/10/2026')?.getMonth()).toBe(9);
    expect(parseExcelDate('04/10/2026 14:30')?.getHours()).toBe(14);
    expect(parseExcelDate('31/09/2026')).toBeNull();
    expect(parseExcelDate('não é data')).toBeNull();
  });
});

describe('calculateMetrics', () => {
  it('considera somente entregas válidas no mês selecionado e calcula configurações explícitas', () => {
    const result = calculateMetrics(workbook, settings);
    expect(result.deliveries).toBe(2);
    expect(result.uniqueVehicles).toBe(2);
    expect(result.statesCount).toBe(2);
    expect(result.deliveryRanking[0]?.name).toBe('Ana');
    expect(result.agreements).toBe(3);
    expect(result.ptCount).toBe(2);
    expect(result.ptShare).toBe(0.5);
  });

  it('não infere acordos nem PT sem configuração completa e valores definidos', () => {
    const unconfigured = calculateMetrics(workbook, {
      ...settings,
      agreementValues: '',
      ptValues: '',
      mapping: { ...settings.mapping, agreementFlag: '', ptFlag: '' },
    });
    expect(unconfigured.agreements).toBeNull();
    expect(unconfigured.agreementRanking).toBeNull();
    expect(unconfigured.ptCount).toBeNull();
    expect(unconfigured.ptShare).toBeNull();
  });
});
