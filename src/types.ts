export type DataRow = Record<string, unknown>;

export interface WorkbookData {
  fileName: string;
  headers: string[];
  rows: DataRow[];
  duplicateCount: number;
}

export interface MetricMapping {
  deliveryOwner: string;
  agreementOwner: string;
  agreementFlag: string;
  ptFlag: string;
  deliveryFlag: string;
  deliveryDate: string;
  uf: string;
  vehicleType: string;
  office: string;
  plate: string;
}

export interface AppSettings {
  month: number;
  year: number;
  mapping: MetricMapping;
  deliveryValues: string;
  agreementValues: string;
  ptValues: string;
}

export interface RankingItem {
  name: string;
  count: number;
  share: number;
}

export interface CountItem {
  name: string;
  count: number;
}

export interface ReportMetrics {
  totalRows: number;
  deliveries: number;
  invalidDeliveryDates: number;
  uniqueVehicles: number | null;
  agreements: number | null;
  ptCount: number | null;
  ptShare: number | null;
  statesCount: number;
  deliveriesByDay: CountItem[];
  deliveriesByType: CountItem[];
  deliveriesByOffice: CountItem[];
  deliveriesByUf: CountItem[];
  ptByUf: CountItem[];
  deliveryRanking: RankingItem[];
  agreementRanking: RankingItem[] | null;
  deliveryChampion: string | null;
  agreementChampion: string | null;
  topState: CountItem | null;
  topVehicleType: CountItem | null;
  hasDeliveryDateMapping: boolean;
  hasAgreementMapping: boolean;
  hasPtMapping: boolean;
  month: number;
  year: number;
}
