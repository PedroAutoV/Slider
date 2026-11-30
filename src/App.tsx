import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CloudUpload,
  Download,
  FileSpreadsheet,
  Info,
  LoaderCircle,
  LockKeyhole,
  Maximize2,
  Presentation,
  Settings2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { autoMapHeaders, calculateMetrics, suggestStatusValues } from './lib/metrics';
import { readWorkbook } from './lib/excel';
import type { AppSettings, MetricMapping, ReportMetrics, WorkbookData } from './types';

const AnimatedSlide = lazy(() => import('./components/Slides').then((module) => ({ default: module.AnimatedSlide })));
const SlideContent = lazy(() => import('./components/Slides').then((module) => ({ default: module.SlideContent })));

type ReportKind = 'deliveries' | 'agreements' | 'pt';
type ReportFiles = Record<ReportKind, WorkbookData | null>;

const SLIDE_COUNT = 9;
const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];
const EMPTY_MAPPING: MetricMapping = {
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

function freshSettings(): AppSettings {
  const now = new Date();
  return {
    month: now.getMonth() + 1,
    year: now.getFullYear(),
    mapping: { ...EMPTY_MAPPING },
    deliveryValues: '',
    agreementValues: '',
    ptValues: '',
  };
}

function loadSettings(): { settings: AppSettings; warning: string } {
  const fallback = freshSettings();
  try {
    const stored = localStorage.getItem('auto-vale-presentation-settings');
    if (!stored) return { settings: fallback, warning: '' };
    const decoded: unknown = JSON.parse(stored);
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)) {
      throw new Error('formato de configurações inválido');
    }
    const parsed = decoded as Record<string, unknown>;
    const month = parsed.month;
    const year = parsed.year;
    if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error('mês salvo fora do intervalo permitido');
    }
    if (typeof year !== 'number' || !Number.isInteger(year) || year < 2000 || year > 2100) {
      throw new Error('ano salvo fora do intervalo permitido');
    }
    const rawMapping = parsed.mapping;
    const mapping = rawMapping && typeof rawMapping === 'object' && !Array.isArray(rawMapping)
      ? rawMapping as Record<string, unknown>
      : {};
    const readField = (field: keyof MetricMapping) => {
      const value = mapping[field];
      return typeof value === 'string' ? value : EMPTY_MAPPING[field];
    };
    return {
      settings: {
        month,
        year,
        mapping: {
          deliveryOwner: readField('deliveryOwner'),
          agreementOwner: readField('agreementOwner'),
          agreementFlag: readField('agreementFlag'),
          ptFlag: readField('ptFlag'),
          deliveryFlag: readField('deliveryFlag'),
          deliveryDate: readField('deliveryDate'),
          uf: readField('uf'),
          vehicleType: readField('vehicleType'),
          office: readField('office'),
          plate: readField('plate'),
        },
        deliveryValues: typeof parsed.deliveryValues === 'string' ? parsed.deliveryValues : '',
        agreementValues: typeof parsed.agreementValues === 'string' ? parsed.agreementValues : '',
        ptValues: typeof parsed.ptValues === 'string' ? parsed.ptValues : '',
      },
      warning: '',
    };
  } catch (caught) {
    const reason = caught instanceof Error ? caught.message : 'erro desconhecido';
    return { settings: fallback, warning: `As configurações locais não puderam ser lidas (${reason}); os valores padrão foram carregados.` };
  }
}

const ROLE_COPY: Record<ReportKind, { title: string; detail: string; label: string }> = {
  deliveries: {
    title: 'Entregas',
    detail: 'Base para datas, produtividade e estados',
    label: 'RELATÓRIO DE ENTREGAS',
  },
  agreements: {
    title: 'Acordos',
    detail: 'Opcional · relatório separado de acordos',
    label: 'RELATÓRIO DE ACORDOS',
  },
  pt: {
    title: 'Perda total (PT)',
    detail: 'Opcional · relatório separado de PT',
    label: 'RELATÓRIO DE PERDA TOTAL',
  },
};

function matchingHeader(headers: string[], expected: string): string {
  const normalized = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLocaleUpperCase('pt-BR');
  return headers.find((header) => normalized(header) === normalized(expected)) ?? '';
}

function withSuggestions(current: AppSettings, loaded: Partial<ReportFiles>): AppSettings {
  let next: AppSettings = { ...current, mapping: { ...current.mapping } };
  const deliveries = loaded.deliveries;
  if (deliveries) {
    const suggested = autoMapHeaders(deliveries.headers);
    const keep = (existing: string, candidate: string) =>
      (existing && deliveries.headers.includes(existing) ? existing : candidate);
    next.mapping = {
      ...next.mapping,
      deliveryDate: suggested.deliveryDate || keep(next.mapping.deliveryDate, suggested.deliveryDate),
      uf: keep(next.mapping.uf, suggested.uf),
      vehicleType: keep(next.mapping.vehicleType, suggested.vehicleType),
      office: keep(next.mapping.office, suggested.office),
      plate: keep(next.mapping.plate, suggested.plate),
      deliveryFlag: suggested.deliveryFlag || keep(next.mapping.deliveryFlag, suggested.deliveryFlag),
      deliveryOwner: suggested.deliveryOwner || keep(next.mapping.deliveryOwner, suggested.deliveryOwner),
    };
    const values = suggestStatusValues(deliveries, 'delivery');
    if (values) next.deliveryValues = values;
  }
  const agreements = loaded.agreements;
  if (agreements) {
    const status = matchingHeader(agreements.headers, 'SITUAÇÃO');
    const values = suggestStatusValues(agreements, 'agreement');
    if (status && values) next.mapping.agreementFlag = status;
    if (values) next.agreementValues = values;
    if (next.mapping.agreementOwner && !agreements.headers.includes(next.mapping.agreementOwner)) {
      next.mapping.agreementOwner = '';
    }
  }
  const pt = loaded.pt;
  if (pt) {
    const status = matchingHeader(pt.headers, 'SITUAÇÃO');
    const values = suggestStatusValues(pt, 'pt');
    if (status && values) next.mapping.ptFlag = status;
    if (values) next.ptValues = values;
  }
  return next;
}

function DropCard({
  kind,
  file,
  workbook,
  onSelect,
}: {
  kind: ReportKind;
  file: File | null;
  workbook: WorkbookData | null;
  onSelect: (kind: ReportKind, file: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const copy = ROLE_COPY[kind];
  const current = file ?? null;
  return (
    <div
      className={`upload-card ${dragging ? 'upload-card-dragging' : ''} ${workbook ? 'upload-card-ready' : ''}`}
      onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        const dropped = event.dataTransfer.files[0];
        if (dropped) onSelect(kind, dropped);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        hidden
        onChange={(event) => {
          const selected = event.currentTarget.files?.[0];
          if (selected) onSelect(kind, selected);
          event.currentTarget.value = '';
        }}
      />
      <div className={`upload-icon ${workbook ? 'upload-icon-ready' : ''}`}>
        {workbook ? <Check size={19} /> : <CloudUpload size={19} />}
      </div>
      <div className="upload-copy">
        <div className="upload-title-row">
          <strong>{copy.title}</strong>
          {kind !== 'deliveries' && <span className="optional-tag">OPCIONAL</span>}
        </div>
        <p>{current?.name ?? workbook?.fileName ?? copy.detail}</p>
        {workbook && <small>{workbook.rows.length} registros válidos · {workbook.duplicateCount} duplicados removidos</small>}
      </div>
      <button className="upload-select" onClick={() => inputRef.current?.click()} type="button">
        {workbook ? 'Trocar arquivo' : 'Selecionar'}
      </button>
    </div>
  );
}

function FieldSelect({
  label,
  value,
  headers,
  onChange,
  hint,
  required = false,
}: {
  label: string;
  value: string;
  headers: string[];
  onChange: (value: string) => void;
  hint?: string;
  required?: boolean;
}) {
  return (
    <label className="setting-field">
      <span>{label}{required && <i> *</i>}</span>
      <div className="select-wrap">
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Não configurado</option>
          {headers.map((header) => <option key={header} value={header}>{header}</option>)}
        </select>
        <ChevronDown size={14} />
      </div>
      {hint && <small>{hint}</small>}
    </label>
  );
}

function MappingPanel({
  open,
  onClose,
  settings,
  setSettings,
  headers,
  onPreviousFile,
  previousName,
  preview,
}: {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  setSettings: (next: AppSettings) => void;
  headers: string[];
  onPreviousFile: (file: File) => void;
  previousName: string | null;
  preview: WorkbookData | null;
}) {
  const previousInput = useRef<HTMLInputElement>(null);
  const updateMapping = (key: keyof MetricMapping, value: string) => {
    setSettings({ ...settings, mapping: { ...settings.mapping, [key]: value } });
  };
  const update = (key: keyof AppSettings, value: string | number) => {
    setSettings({ ...settings, [key]: value });
  };
  if (!open) return null;
  return (
    <div className="settings-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <aside className="settings-panel">
        <div className="settings-head">
          <div><span className="eyebrow">PERSONALIZAÇÃO</span><h2>Configurar dados</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Fechar configurações"><X size={18} /></button>
        </div>
        <p className="settings-intro">Associe os campos da planilha aos indicadores. As escolhas ficam salvas apenas neste navegador.</p>

        <section className="settings-section">
          <h3>Período de referência</h3>
          <div className="period-fields">
            <label className="setting-field"><span>Mês</span>
              <div className="select-wrap">
                <select value={settings.month} onChange={(event) => update('month', Number(event.target.value))}>
                  {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select><ChevronDown size={14} />
              </div>
            </label>
            <label className="setting-field"><span>Ano</span><input type="number" min="2000" max="2100" value={settings.year} onChange={(event) => update('year', Number(event.target.value))} /></label>
          </div>
        </section>

        <section className="settings-section">
          <h3>Entregas</h3>
          <FieldSelect label="Data de entrega" value={settings.mapping.deliveryDate} headers={headers} onChange={(value) => updateMapping('deliveryDate', value)} hint="Usada para filtrar o mês de referência." required />
          <FieldSelect label="Status da entrega" value={settings.mapping.deliveryFlag} headers={headers} onChange={(value) => updateMapping('deliveryFlag', value)} hint="Opcional. Associe SITUAÇÃO para contar apenas status selecionados." />
          <label className="setting-field"><span>Valores considerados entregues</span><input value={settings.deliveryValues} onChange={(event) => update('deliveryValues', event.target.value)} placeholder="Ex.: ENTREGUE" /><small>Separe valores por vírgula. Deixe vazio para usar apenas a data.</small></label>
          <FieldSelect label="Responsável pelas entregas" value={settings.mapping.deliveryOwner} headers={headers} onChange={(value) => updateMapping('deliveryOwner', value)} hint="Escolha a coluna correta. ATENDENTE e ORÇAMENTISTA não são presumidos." />
          <FieldSelect label="Unidade federativa (UF)" value={settings.mapping.uf} headers={headers} onChange={(value) => updateMapping('uf', value)} />
          <FieldSelect label="Tipo de veículo" value={settings.mapping.vehicleType} headers={headers} onChange={(value) => updateMapping('vehicleType', value)} />
          <FieldSelect label="Oficina" value={settings.mapping.office} headers={headers} onChange={(value) => updateMapping('office', value)} hint="Usada no ranking das cinco oficinas com mais entregas." />
          <FieldSelect label="Placa" value={settings.mapping.plate} headers={headers} onChange={(value) => updateMapping('plate', value)} hint="Opcional. Permite calcular veículos únicos." />
        </section>

        <section className="settings-section">
          <h3>Acordos</h3>
          <FieldSelect label="Coluna que identifica o acordo" value={settings.mapping.agreementFlag} headers={headers} onChange={(value) => updateMapping('agreementFlag', value)} />
          <label className="setting-field"><span>Valores que representam acordo</span><input value={settings.agreementValues} onChange={(event) => update('agreementValues', event.target.value)} placeholder="Ex.: ACORDO COM ASSOCIADO" /><small>Não usamos COTA PAGA como substituto de acordo.</small></label>
          <FieldSelect label="Responsável pelo acordo" value={settings.mapping.agreementOwner} headers={headers} onChange={(value) => updateMapping('agreementOwner', value)} hint="Escolha o responsável correto; não é inferido da coluna de entregas." />
        </section>

        <section className="settings-section">
          <h3>Perda total (PT)</h3>
          <FieldSelect label="Coluna que identifica PT" value={settings.mapping.ptFlag} headers={headers} onChange={(value) => updateMapping('ptFlag', value)} />
          <label className="setting-field"><span>Valores que representam PT</span><input value={settings.ptValues} onChange={(event) => update('ptValues', event.target.value)} placeholder="Ex.: PERDA TOTAL, PERCA TOTAL" /><small>Somente valores configurados são classificados como PT.</small></label>
        </section>

        <section className="settings-section previous-section">
          <h3>Comparativo mensal</h3>
          <p>Adicione o relatório do mês anterior. O arquivo fica somente na memória durante a sessão.</p>
          <input ref={previousInput} type="file" accept=".xlsx,.xls" hidden onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            if (file) onPreviousFile(file);
            event.currentTarget.value = '';
          }} />
          <button className="secondary-button wide" onClick={() => previousInput.current?.click()}>
            <FileSpreadsheet size={16} /> {previousName ?? 'Selecionar relatório anterior'}
          </button>
        </section>

        <section className="settings-section preview-section">
          <h3>Prévia dos dados importados</h3>
          {preview ? (
            <>
              <p>{preview.fileName} · exibindo até 4 registros e 5 colunas.</p>
              <div className="preview-table-wrap">
                <table className="preview-table">
                  <thead><tr>{preview.headers.slice(0, 5).map((header) => <th key={header}>{header}</th>)}</tr></thead>
                  <tbody>
                    {preview.rows.slice(0, 4).map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {preview.headers.slice(0, 5).map((header) => {
                          const value = row[header];
                          const display = value instanceof Date
                            ? value.toLocaleDateString('pt-BR')
                            : String(value ?? '—').replace(/\s+/g, ' ').slice(0, 34);
                          return <td key={header} title={display}>{display || '—'}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : <p>Importe um relatório de entregas para visualizar uma amostra local.</p>}
        </section>

        <div className="settings-footer">
          <span><ShieldCheck size={14} /> Planilhas não são salvas</span>
          <button className="primary-button" onClick={onClose}><Check size={15} /> Salvar configurações</button>
        </div>
      </aside>
    </div>
  );
}

function App() {
  const [initialConfig] = useState(loadSettings);
  const [settings, setSettingsState] = useState<AppSettings>(initialConfig.settings);
  const [reports, setReports] = useState<ReportFiles>({ deliveries: null, agreements: null, pt: null });
  const [previousWorkbook, setPreviousWorkbook] = useState<WorkbookData | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<Partial<Record<ReportKind, File>>>({});
  const [loadingRole, setLoadingRole] = useState<ReportKind | 'previous' | null>(null);
  const [error, setError] = useState(initialConfig.warning);
  const [notice, setNotice] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [presentation, setPresentation] = useState(false);
  const [slide, setSlide] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(0);
  const deckRef = useRef<HTMLDivElement>(null);
  const presentationRef = useRef<HTMLDivElement>(null);

  const setSettings = (next: AppSettings) => setSettingsState(next);
  useEffect(() => {
    try {
      localStorage.setItem('auto-vale-presentation-settings', JSON.stringify(settings));
    } catch (caught) {
      const reason = caught instanceof Error ? caught.message : 'erro desconhecido';
      setError(`Não foi possível salvar as configurações neste navegador: ${reason}`);
    }
  }, [settings]);

  const headers = useMemo(() => [...new Set(Object.values(reports).flatMap((report) => report?.headers ?? []))], [reports]);
  const metrics = useMemo<ReportMetrics | null>(() => {
    if (!reports.deliveries) return null;
    return calculateMetrics(reports.deliveries, settings, settings.month, settings.year, {
      agreements: reports.agreements,
      pt: reports.pt,
    });
  }, [reports, settings]);
  const previousMetrics = useMemo(() => {
    if (!previousWorkbook) return null;
    const previousMonth = settings.month === 1 ? 12 : settings.month - 1;
    const previousYear = settings.month === 1 ? settings.year - 1 : settings.year;
    return calculateMetrics(previousWorkbook, settings, previousMonth, previousYear);
  }, [previousWorkbook, settings]);

  const importSelectedFiles = async () => {
    const entries = Object.entries(selectedFiles) as Array<[ReportKind, File]>;
    if (!entries.length) {
      setError('Selecione pelo menos o relatório de entregas antes de importar.');
      return;
    }
    setError('');
    setNotice('');
    try {
      const loaded: Partial<ReportFiles> = {};
      for (const [kind, file] of entries) {
        setLoadingRole(kind);
        loaded[kind] = await readWorkbook(file);
      }
      setReports((current) => ({ ...current, ...loaded }));
      setSettingsState((current) => withSuggestions(current, loaded));
      setSelectedFiles({});
      const totalDuplicates = Object.values(loaded).reduce((sum, item) => sum + (item?.duplicateCount ?? 0), 0);
      const totalRows = Object.values(loaded).reduce((sum, item) => sum + (item?.rows.length ?? 0), 0);
      setNotice(`${totalRows.toLocaleString('pt-BR')} registros válidos processados localmente.${totalDuplicates ? ` ${totalDuplicates} duplicados foram removidos.` : ''}`);
      if (!reports.deliveries && !loaded.deliveries) setError('Para montar a apresentação, importe também o relatório de entregas.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível ler o arquivo selecionado.');
    } finally {
      setLoadingRole(null);
    }
  };

  const loadPreviousFile = async (file: File) => {
    setLoadingRole('previous');
    setError('');
    try {
      const result = await readWorkbook(file);
      setPreviousWorkbook(result);
      setNotice(`Relatório anterior carregado para comparação: ${result.rows.length.toLocaleString('pt-BR')} registros.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível ler o relatório anterior.');
    } finally {
      setLoadingRole(null);
    }
  };

  const goToSlide = (next: number) => setSlide(Math.max(0, Math.min(SLIDE_COUNT - 1, next)));

  const startPresentation = () => {
    if (!metrics) {
      setError('Importe o relatório de entregas para montar a apresentação.');
      return;
    }
    setError('');
    setSlide(0);
    setPresentation(true);
  };

  useEffect(() => {
    if (!presentation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight' || event.key === 'PageDown') {
        event.preventDefault();
        setSlide((value) => Math.min(SLIDE_COUNT - 1, value + 1));
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault();
        setSlide((value) => Math.max(0, value - 1));
      } else if (event.key === 'Home') {
        setSlide(0);
      } else if (event.key === 'End') {
        setSlide(SLIDE_COUNT - 1);
      } else if (event.key === 'Escape' && document.fullscreenElement) {
        void document.exitFullscreen();
      }
    };
    const onFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreen);
    };
  }, [presentation]);

  const beginFullscreen = async () => {
    try {
      await presentationRef.current?.requestFullscreen();
      setFullscreen(true);
    } catch {
      setError('O navegador não permitiu iniciar a tela cheia. Use a tecla F11 ou tente novamente.');
    }
  };

  const exportPdf = async () => {
    const nodes = deckRef.current?.querySelectorAll<HTMLElement>('[data-pdf-slide]');
    if (!nodes || nodes.length !== SLIDE_COUNT) {
      setError('Os slides ainda estão sendo preparados. Aguarde um momento e tente exportar novamente.');
      return;
    }
    setPdfExporting(true);
    setPdfProgress(0);
    setError('');
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);
      await document.fonts.ready;
      const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [297, 167.0625], compress: true });
      for (let index = 0; index < nodes.length; index += 1) {
        const canvas = await html2canvas(nodes[index], {
          scale: 1.5,
          backgroundColor: '#07111f',
          logging: false,
          width: 1280,
          height: 720,
        });
        if (index > 0) pdf.addPage([297, 167.0625], 'landscape');
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, 297, 167.0625);
        canvas.width = 0;
        canvas.height = 0;
        setPdfProgress(index + 1);
      }
      pdf.save(`auto-vale-resultados-${settings.year}-${String(settings.month).padStart(2, '0')}.pdf`);
    } catch (caught) {
      setError(caught instanceof Error ? `Falha ao exportar PDF: ${caught.message}` : 'Falha ao exportar PDF.');
    } finally {
      setPdfExporting(false);
      setPdfProgress(0);
    }
  };

  if (presentation && metrics) {
    return (
      <div className="presentation-shell" ref={presentationRef}>
        <div className="presentation-toolbar">
          <button className="toolbar-brand" onClick={() => setPresentation(false)}><span className="brand-mark">AV</span><span>AUTO VALE <small>RESULTADOS</small></span></button>
          <div className="toolbar-period">{MONTHS[settings.month - 1]} {settings.year}</div>
          <div className="toolbar-actions">
            <button className="toolbar-button" onClick={() => setSettingsOpen(true)} title="Configurações"><Settings2 size={16} /><span>Configurar</span></button>
            <button className="toolbar-button" onClick={() => void exportPdf()} disabled={pdfExporting} title="Exportar apresentação em PDF">
              {pdfExporting ? <LoaderCircle className="spin" size={16} /> : <Download size={16} />}
              <span>{pdfExporting ? `Exportando ${pdfProgress}/${SLIDE_COUNT}…` : 'Exportar PDF'}</span>
            </button>
            <button className="toolbar-button toolbar-fullscreen" onClick={() => void beginFullscreen()} title={fullscreen ? 'Tela cheia ativa' : 'Iniciar tela cheia'}>
              <Maximize2 size={16} /><span>{fullscreen ? 'Em tela cheia' : 'Tela cheia'}</span>
            </button>
            <button className="toolbar-close" onClick={() => setPresentation(false)} aria-label="Sair da apresentação"><X size={17} /></button>
          </div>
        </div>
        <div className="presentation-stage">
          {error && <div className="presentation-error"><Info size={15} />{error}<button onClick={() => setError('')}><X size={14} /></button></div>}
          <div className="slide-viewport">
            <AnimatePresence mode="wait">
              <Suspense fallback={<div className="slide-loading">Preparando apresentação…</div>}>
                <AnimatedSlide slideKey={slide}>
                  <SlideContent index={slide} metrics={metrics} previousMetrics={previousMetrics} settings={settings} />
                </AnimatedSlide>
              </Suspense>
            </AnimatePresence>
          </div>
        </div>
        <div className="presentation-controls">
          <button className="nav-button" onClick={() => goToSlide(slide - 1)} disabled={slide === 0} aria-label="Slide anterior"><ChevronLeft size={19} /></button>
          <div className="progress-wrap">
            <div className="progress-meta"><span>SLIDE {String(slide + 1).padStart(2, '0')}</span><span>{String(SLIDE_COUNT).padStart(2, '0')}</span></div>
            <div className="progress-track"><i style={{ width: `${((slide + 1) / SLIDE_COUNT) * 100}%` }} /></div>
          </div>
          <span className="slide-count">{String(slide + 1).padStart(2, '0')} <i>/</i> {String(SLIDE_COUNT).padStart(2, '0')}</span>
          <button className="nav-button nav-button-next" onClick={() => goToSlide(slide + 1)} disabled={slide === SLIDE_COUNT - 1} aria-label="Próximo slide"><ChevronRight size={19} /></button>
        </div>
        <div className="pdf-render-stage" ref={deckRef} aria-hidden="true">
          <Suspense fallback={null}>
            {Array.from({ length: SLIDE_COUNT }, (_, index) => (
              <div className="pdf-slide" data-pdf-slide key={index}>
                <SlideContent index={index} metrics={metrics} previousMetrics={previousMetrics} settings={settings} />
              </div>
            ))}
          </Suspense>
        </div>
        <MappingPanel
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          setSettings={setSettings}
          headers={headers}
          onPreviousFile={loadPreviousFile}
          previousName={previousWorkbook?.fileName ?? null}
          preview={reports.deliveries}
        />
      </div>
    );
  }

  const loadedRows = Object.values(reports).reduce((sum, report) => sum + (report?.rows.length ?? 0), 0);
  const selectedCount = Object.keys(selectedFiles).length;
  return (
    <main className="app-shell">
      <div className="ambient ambient-one" /><div className="ambient ambient-two" />
      <header className="app-header">
        <a className="brand-lockup" href="#" onClick={(event) => event.preventDefault()}>
          <span className="brand-mark">AV</span>
          <span className="brand-name">AUTO VALE<small>EXCELÊNCIA EM MOVIMENTO</small></span>
        </a>
        <div className="header-right">
          <div className="privacy-chip"><LockKeyhole size={13} /><span>ARQUIVOS PROCESSADOS LOCALMENTE</span></div>
          <button className="header-settings" onClick={() => setSettingsOpen(true)}><Settings2 size={16} /><span>Configurar</span></button>
        </div>
      </header>

      <section className="welcome-section">
        <div className="welcome-copy">
          <span className="eyebrow"><i /> APRESENTAÇÕES EXECUTIVAS</span>
          <h1>Resultados que<br /><em>movem a operação.</em></h1>
          <p>Transforme seus relatórios operacionais em uma apresentação executiva pronta para compartilhar.</p>
          <div className="welcome-period">
            <label><span>PERÍODO DE REFERÊNCIA</span>
              <div className="period-picker">
                <select value={settings.month} onChange={(event) => setSettings({ ...settings, month: Number(event.target.value) })}>
                  {MONTHS.map((month, index) => <option key={month} value={index + 1}>{month}</option>)}
                </select>
                <input aria-label="Ano de referência" type="number" min="2000" max="2100" value={settings.year} onChange={(event) => setSettings({ ...settings, year: Number(event.target.value) })} />
                <ChevronDown size={14} />
              </div>
            </label>
            <span className="period-caption">RELATÓRIO MENSAL</span>
          </div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="art-ring art-ring-one" /><div className="art-ring art-ring-two" />
          <div className="art-monogram">AV</div><div className="art-caption">DRIVE PERFORMANCE</div>
          <div className="art-coordinate">19°55' · 43°56'</div>
        </div>
      </section>

      <section className="import-section">
        <div className="section-heading">
          <div><span className="eyebrow">01 / IMPORTAÇÃO</span><h2>Adicione os relatórios do mês</h2><p>Arraste os arquivos para a área correspondente ou selecione no seu dispositivo.</p></div>
          {loadedRows > 0 && <div className="loaded-badge"><Check size={14} />{loadedRows.toLocaleString('pt-BR')} registros carregados</div>}
        </div>
        <div className="upload-grid">
          {(['deliveries', 'agreements', 'pt'] as ReportKind[]).map((kind) => (
            <DropCard
              key={kind}
              kind={kind}
              file={selectedFiles[kind] ?? null}
              workbook={reports[kind]}
              onSelect={(selectedKind, file) => {
                setError('');
                setNotice('');
                setSelectedFiles((current) => ({ ...current, [selectedKind]: file }));
              }}
            />
          ))}
        </div>
        {error && <div className="error-banner"><Info size={15} />{error}</div>}
        {notice && <div className="success-banner"><Check size={15} />{notice}</div>}
        {loadingRole && <div className="loading-row"><LoaderCircle className="spin" size={15} />Lendo e validando {loadingRole === 'previous' ? 'relatório anterior' : ROLE_COPY[loadingRole].title} no navegador…</div>}
        <div className="import-actions">
          <div className="import-note"><Info size={14} /><span>Os relatórios de acordos e PT são opcionais. Não associamos responsáveis sem sua configuração.</span></div>
          <button className="primary-button import-button" onClick={() => void importSelectedFiles()} disabled={loadingRole !== null || selectedCount === 0}>
            {loadingRole && loadingRole !== 'previous' ? <LoaderCircle className="spin" size={16} /> : <FileSpreadsheet size={16} />}
            IMPORTAR RELATÓRIOS
            <ArrowRight size={16} />
          </button>
        </div>
      </section>

      {reports.deliveries && metrics && (
        <section className="prepared-card">
          <div className="prepared-icon"><Presentation size={20} /></div>
          <div className="prepared-copy"><span>APRESENTAÇÃO PRONTA PARA REVISÃO</span><strong>{MONTHS[settings.month - 1]} {settings.year}</strong><small>{metrics.deliveries.toLocaleString('pt-BR')} entregas com data válida · {metrics.invalidDeliveryDates.toLocaleString('pt-BR')} registros sem data de entrega válida</small></div>
          <button className="secondary-button" onClick={() => setSettingsOpen(true)}><Settings2 size={15} /> Revisar mapeamentos</button>
          <button className="primary-button" onClick={startPresentation}>INICIAR APRESENTAÇÃO <ArrowRight size={16} /></button>
        </section>
      )}

      <footer className="app-footer">
        <div className="footer-privacy"><ShieldCheck size={15} /><span>PRIVACIDADE POR DESIGN</span><i /><small>Seus dados não saem deste navegador.</small></div>
        <span>© AUTO VALE · APRESENTAÇÃO DE RESULTADOS</span>
      </footer>
      <MappingPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        setSettings={setSettings}
        headers={headers}
        onPreviousFile={loadPreviousFile}
        previousName={previousWorkbook?.fileName ?? null}
        preview={reports.deliveries}
      />
    </main>
  );
}

export default App;
