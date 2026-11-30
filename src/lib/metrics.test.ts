import { describe, expect, it } from 'vitest';
import { autoMapHeaders, calculateMetrics, parseExcelDate } from './metrics';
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
    office: '',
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
  it('identifica ORÇAMENTISTA e conta placas distintas entregues no ranking', () => {
    const duplicateWorkbook: WorkbookData = {
      fileName: 'entregues.xlsx',
      headers: ['PLACA', 'ENTREGA', 'SITUAÇÃO', 'ORÇAMENTISTA'],
      duplicateCount: 0,
      rows: [
        { PLACA: 'ABC1D23', ENTREGA: '15/11/2026', SITUAÇÃO: 'ENTREGUE', ORÇAMENTISTA: 'Maria' },
        { PLACA: 'ABC1D23', ENTREGA: '16/11/2026', SITUAÇÃO: 'ENTREGUE', ORÇAMENTISTA: 'Maria' },
        { PLACA: 'DEF4G56', ENTREGA: '17/11/2026', SITUAÇÃO: 'PENDENTE', ORÇAMENTISTA: 'João' },
        { PLACA: 'GHI7J89', ENTREGA: '18/11/2026', SITUAÇÃO: 'ENTREGUE', ORÇAMENTISTA: 'João' },
        { PLACA: 'JKL0M12', ENTREGA: null, SITUAÇÃO: 'ENTREGUE', ORÇAMENTISTA: 'João' },
      ],
    };
    const result = calculateMetrics(duplicateWorkbook, {
      ...settings,
      month: 11,
      year: 2026,
      deliveryValues: 'ENTREGUE',
      mapping: {
        ...settings.mapping,
        deliveryOwner: 'ORÇAMENTISTA',
        deliveryFlag: 'SITUAÇÃO',
        deliveryDate: 'ENTREGA',
        plate: 'PLACA',
      },
    });

    expect(autoMapHeaders(duplicateWorkbook.headers).deliveryOwner).toBe('ORÇAMENTISTA');
    expect(result.deliveries).toBe(3);
    expect(result.uniqueVehicles).toBe(3);
    expect(result.deliveriesByDay[14]?.count).toBe(1);
    expect(result.deliveriesByDay[17]?.count).toBe(1);
    expect(result.deliveriesByDay.reduce((total, item) => total + item.count, 0)).toBe(2);
    expect(result.deliveryRanking).toEqual([
      { name: 'João', count: 2, share: 2 / 3 },
      { name: 'Maria', count: 1, share: 1 / 3 },
    ]);
  });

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

  it('classifica as cinco oficinas com mais entregas válidas no mês', () => {
    const officeWorkbook: WorkbookData = {
      fileName: 'oficinas.xlsx',
      headers: ['PLACA', 'ENTREGA', 'SITUAÇÃO', 'OFICINA'],
      duplicateCount: 0,
      rows: [
        { PLACA: 'AAA0001', ENTREGA: '03/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina A' },
        { PLACA: 'AAA0002', ENTREGA: '04/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina A' },
        { PLACA: 'AAA0003', ENTREGA: '05/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina A' },
        { PLACA: 'BBB0001', ENTREGA: '06/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina B' },
        { PLACA: 'BBB0002', ENTREGA: '07/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina B' },
        { PLACA: 'CCC0001', ENTREGA: '08/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina C' },
        { PLACA: 'DDD0001', ENTREGA: '09/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina D' },
        { PLACA: 'EEE0001', ENTREGA: '10/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina E' },
        { PLACA: 'FFF0001', ENTREGA: '11/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina F' },
        { PLACA: 'GGG0001', ENTREGA: '12/10/2026', SITUAÇÃO: 'ENTREGUE', OFICINA: 'Oficina G' },
        { PLACA: 'HHH0001', ENTREGA: '13/10/2026', SITUAÇÃO: 'PENDENTE', OFICINA: 'Oficina A' },
        { PLACA: 'III0001', ENTREGA: '03/11/2026', SITUAÇÃO: 'PENDENTE', OFICINA: 'Oficina A' },
      ],
    };
    const mapping = autoMapHeaders(officeWorkbook.headers);
    const result = calculateMetrics(officeWorkbook, {
      ...settings,
      deliveryValues: 'ENTREGUE',
      mapping: { ...settings.mapping, ...mapping, deliveryFlag: 'SITUAÇÃO' },
    });

    expect(mapping.office).toBe('OFICINA');
    expect(result.deliveriesByOffice).toEqual([
      { name: 'Oficina A', count: 3 },
      { name: 'Oficina B', count: 2 },
      { name: 'Oficina C', count: 1 },
      { name: 'Oficina D', count: 1 },
      { name: 'Oficina E', count: 1 },
      { name: 'Oficina F', count: 1 },
      { name: 'Oficina G', count: 1 },
    ]);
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
