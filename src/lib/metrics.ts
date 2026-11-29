import type {
  AppSettings,
  CountItem,
  DataRow,
  MetricMapping,
  RankingItem,
  ReportMetrics,
  WorkbookData,
} from '../types';

const blankMapping: MetricMapping = {
  deliveryOwner: '',
  agreementOwner: '',
  agreementFlag: '',
  ptFlag: '',
  deliveryFlag: '',
  deliveryDate: '',
  uf: '',
  vehicleType: '',
  office: '',
  plate: '',
};

export function normalizeText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .trim()
    .replace(/\s+/g, ' ');
}

export function autoMapHeaders(headers: string[]): MetricMapping {
  const byNormalized = new Map(headers.map((header) => [normalizeText(header), header]));
  const exact = (names: string[]): string => {
    for (const name of names) {
      const found = byNormalized.get(normalizeText(name));
      if (found) return found;
    }
    return '';
  };
  return {
    ...blankMapping,
    deliveryDate: exact(['ENTREGA']),
    uf: exact(['UF']),
    vehicleType: exact(['TIPO DE VEÍCULO']),
    office: exact(['OFICINA']),
    plate: exact(['PLACA']),
    deliveryOwner: exact(['ORÇAMENTISTA', 'ORCAMENTISTA']),
    agreementFlag: exact(['ACORDO', 'REALIZOU ACORDO', 'STATUS DO ACORDO']),
    ptFlag: exact(['PT', 'PERDA TOTAL', 'VEÍCULO PT']),
    deliveryFlag: exact(['STATUS DA ENTREGA', 'SITUAÇÃO']),
  };
}

export function suggestStatusValues(
  workbook: WorkbookData,
  kind: 'delivery' | 'agreement' | 'pt',
): string {
  const expected: Record<typeof kind, string[]> = {
    delivery: ['entregue'],
    agreement: ['acordo com associado', 'acordo realizado', 'acordo'],
    pt: ['perda total', 'perca total', 'pt'],
  };
  const mapping = autoMapHeaders(workbook.headers);
  const column = kind === 'delivery' ? mapping.deliveryFlag : kind === 'agreement' ? 'SITUAÇÃO' : 'SITUAÇÃO';
  const selectedColumn = workbook.headers.find((header) => normalizeText(header) === normalizeText(column));
  if (!selectedColumn) return '';
  const observed = new Map<string, string>();
  workbook.rows.forEach((row) => {
    const raw = String(row[selectedColumn] ?? '').trim();
    const normalized = normalizeText(raw);
    if (expected[kind].includes(normalized) && raw) observed.set(normalized, raw);
  });
  return [...observed.values()].join(', ');
}

export function parseExcelDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const wholeDays = Math.floor(value);
    if (wholeDays === 60) return null;
    const daysSinceEpoch = wholeDays > 60 ? wholeDays - 1 : wholeDays;
    const date = new Date(1899, 11, 31);
    date.setDate(date.getDate() + daysSinceEpoch);
    date.setTime(date.getTime() + Math.round((value - wholeDays) * 86_400_000));
    return Number.isNaN(date.getTime()) ? null : date;
  }
  if (typeof value !== 'string' || value.trim() === '') return null;
  const text = value.trim();
  const local = text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?)?$/);
  if (local) {
    const date = new Date(
      Number(local[3]),
      Number(local[2]) - 1,
      Number(local[1]),
      Number(local[4] ?? 0),
      Number(local[5] ?? 0),
      Number(local[6] ?? 0),
      Number((local[7] ?? '0').padEnd(3, '0')),
    );
    if (
      date.getFullYear() !== Number(local[3]) ||
      date.getMonth() !== Number(local[2]) - 1 ||
      date.getDate() !== Number(local[1]) ||
      date.getHours() !== Number(local[4] ?? 0) ||
      date.getMinutes() !== Number(local[5] ?? 0) ||
      date.getSeconds() !== Number(local[6] ?? 0)
    ) return null;
    return date;
  }
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    if (
      date.getFullYear() !== Number(iso[1]) ||
      date.getMonth() !== Number(iso[2]) - 1 ||
      date.getDate() !== Number(iso[3])
    ) return null;
    return date;
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getValue(row: DataRow, column: string): unknown {
  return column ? row[column] : null;
}

function groupCount(values: string[]): CountItem[] {
  const counts = new Map<string, number>();
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

function ranking(
  rows: DataRow[],
  ownerColumn: string,
  plateColumn = '',
  uniqueByPlate = false,
): RankingItem[] {
  if (uniqueByPlate) {
    if (!plateColumn) return [];
    const plateSets = new Map<string, Set<string>>();
    rows.forEach((row) => {
      const name = String(getValue(row, ownerColumn) ?? '').trim();
      const plate = String(getValue(row, plateColumn) ?? '').trim().toLocaleUpperCase('pt-BR');
      if (!name || !plate) return;
      const plates = plateSets.get(name) ?? new Set<string>();
      plates.add(plate);
      plateSets.set(name, plates);
    });
    const counts = [...plateSets].map(([name, plates]) => ({ name, count: plates.size }));
    const total = counts.reduce((sum, item) => sum + item.count, 0);
    return counts
      .map(({ name, count }) => ({ name, count, share: total ? count / total : 0 }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
  }
  const counts = new Map<string, number>();
  rows.forEach((row) => {
    const name = String(getValue(row, ownerColumn) ?? '').trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
  return [...counts]
    .map(([name, count]) => ({ name, count, share: total ? count / total : 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

function parseTokens(value: string): string[] {
  return value.split(/[,\n;]/).map(normalizeText).filter(Boolean);
}

function matchesTokens(value: unknown, tokens: string[]): boolean {
  const normalized = normalizeText(value);
  return Boolean(normalized) && tokens.includes(normalized);
}

export function calculateMetrics(
  workbook: WorkbookData,
  settings: AppSettings,
  month = settings.month,
  year = settings.year,
  supplementary: { agreements?: WorkbookData | null; pt?: WorkbookData | null } = {},
): ReportMetrics {
  const { mapping } = settings;
  const deliveries: Array<{ row: DataRow; date: Date | null }> = [];
  let invalidDeliveryDates = 0;
  const deliveryTokens = parseTokens(settings.deliveryValues);
  const statusFiltersDeliveries = Boolean(mapping.deliveryFlag && deliveryTokens.length);
  for (const row of workbook.rows) {
    if (statusFiltersDeliveries && !matchesTokens(getValue(row, mapping.deliveryFlag), deliveryTokens)) continue;
    const date = parseExcelDate(getValue(row, mapping.deliveryDate));
    if (statusFiltersDeliveries) {
      deliveries.push({ row, date });
      if (!date) invalidDeliveryDates += 1;
    } else if (date && date.getFullYear() === year && date.getMonth() + 1 === month) {
      deliveries.push({ row, date });
    } else if (!date) {
      invalidDeliveryDates += 1;
    }
  }
  if (mapping.plate) {
    const uniqueDeliveries: Array<{ row: DataRow; date: Date | null }> = [];
    const seenPlates = new Set<string>();
    deliveries.forEach((delivery) => {
      const plate = String(getValue(delivery.row, mapping.plate) ?? '').trim().toLocaleUpperCase('pt-BR');
      if (!plate) {
        uniqueDeliveries.push(delivery);
        return;
      }
      if (seenPlates.has(plate)) return;
      seenPlates.add(plate);
      uniqueDeliveries.push(delivery);
    });
    deliveries.splice(0, deliveries.length, ...uniqueDeliveries);
  }
  const deliveredRows = deliveries.map(({ row }) => row);
  const agreementTokens = parseTokens(settings.agreementValues);
  const ptTokens = parseTokens(settings.ptValues);
  const hasAgreementMapping = Boolean(mapping.agreementFlag && agreementTokens.length);
  const hasPtMapping = Boolean(mapping.ptFlag && ptTokens.length);
  const agreementSource = supplementary.agreements ?? workbook;
  const ptSource = supplementary.pt ?? workbook;
  const agreementRows = hasAgreementMapping
    ? agreementSource.rows.filter((row) => matchesTokens(getValue(row, mapping.agreementFlag), agreementTokens))
    : [];
  const ptRows = hasPtMapping
    ? ptSource.rows.filter((row) => matchesTokens(getValue(row, mapping.ptFlag), ptTokens))
    : [];
  const monthDays = new Date(year, month, 0).getDate();
  const countsByDay = new Map<number, number>();
  deliveries.forEach(({ date }) => {
    if (date && date.getFullYear() === year && date.getMonth() + 1 === month) {
      countsByDay.set(date.getDate(), (countsByDay.get(date.getDate()) ?? 0) + 1);
    }
  });
  const deliveriesByDay = Array.from({ length: monthDays }, (_, index) => ({
    name: String(index + 1).padStart(2, '0'),
    count: countsByDay.get(index + 1) ?? 0,
  }));
  const deliveriesByUf = groupCount(
    deliveredRows
      .map((row) => String(getValue(row, mapping.uf) ?? '').trim().toLocaleUpperCase('pt-BR'))
      .filter(Boolean),
  );
  const deliveriesByType = groupCount(
    deliveredRows.map((row) => String(getValue(row, mapping.vehicleType) ?? '').trim() || 'Não informado'),
  );
  const deliveriesByOffice = groupCount(
    deliveredRows
      .map((row) => String(getValue(row, mapping.office) ?? '').trim())
      .filter(Boolean),
  );
  const ptByUf = groupCount(
    ptRows
      .map((row) => String(getValue(row, mapping.uf) ?? '').trim().toLocaleUpperCase('pt-BR'))
      .filter(Boolean),
  );
  const plates = mapping.plate
    ? deliveredRows.map((row) => String(getValue(row, mapping.plate) ?? '').trim().toLocaleUpperCase('pt-BR')).filter(Boolean)
    : [];
  const deliveryRanking = mapping.deliveryOwner
    ? ranking(deliveredRows, mapping.deliveryOwner, mapping.plate, true)
    : [];
  const agreementRanking = hasAgreementMapping && mapping.agreementOwner
    ? ranking(agreementRows, mapping.agreementOwner)
    : null;
  const ptCount = hasPtMapping ? ptRows.length : null;

  return {
    totalRows: workbook.rows.length,
    deliveries: deliveries.length,
    invalidDeliveryDates,
    uniqueVehicles: mapping.plate ? new Set(plates).size : null,
    agreements: hasAgreementMapping ? agreementRows.length : null,
    ptCount,
    ptShare: hasPtMapping && !supplementary.pt && workbook.rows.length ? ptRows.length / workbook.rows.length : null,
    statesCount: deliveriesByUf.length,
    deliveriesByDay,
    deliveriesByType,
    deliveriesByOffice,
    deliveriesByUf,
    ptByUf,
    deliveryRanking,
    agreementRanking,
    deliveryChampion: deliveryRanking[0]?.name ?? null,
    agreementChampion: agreementRanking?.[0]?.name ?? null,
    topState: deliveriesByUf[0] ?? null,
    topVehicleType: deliveriesByType[0] ?? null,
    hasDeliveryDateMapping: Boolean(mapping.deliveryDate),
    hasAgreementMapping,
    hasPtMapping,
    month,
    year,
  };
}
