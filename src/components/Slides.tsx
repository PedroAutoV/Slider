import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CarFront, CheckCircle2, MapPin, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppSettings, CountItem, ReportMetrics } from '../types';
import brazilStates from '../data/brazilStates.json';

const GOLD = '#d8b46a';
const COLORS = ['#d8b46a', '#8ca8c8', '#667b98', '#51637d', '#3d4c62', '#2d3b50'];

const number = new Intl.NumberFormat('pt-BR');
const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 });
const monthYear = (month: number, year: number) =>
  new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date(year, month - 1, 1));

export function SlideFrame({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`slide-frame ${className}`}>
      <div className="slide-grain" />
      <div className="slide-content">{children}</div>
    </div>
  );
}

function SlideHeading({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  return (
    <div className="slide-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h2>{title}</h2>
      {detail && <p>{detail}</p>}
    </div>
  );
}

function ValueCard({ label, value, note, icon: Icon }: {
  label: string;
  value: string;
  note?: string;
  icon: typeof CarFront;
}) {
  return (
    <div className="value-card">
      <div className="value-card-icon"><Icon size={17} strokeWidth={1.7} /></div>
      <span className="value-card-label">{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </div>
  );
}

function RankList({ items, empty, suffix = 'entregas' }: { items: ReportMetrics['deliveryRanking']; empty: string; suffix?: string }) {
  if (!items.length) return <div className="empty-state compact">{empty}</div>;
  const max = items[0].count || 1;
  return (
    <div className="rank-list">
      {items.slice(0, 8).map((item, index) => (
        <div className={`rank-row ${index === 0 ? 'rank-row-first' : ''}`} key={item.name}>
          <span className="rank-position">{String(index + 1).padStart(2, '0')}</span>
          <div className="rank-person">
            <div className="rank-name-line">
              <strong>{item.name}</strong>
              <span>{number.format(item.count)} {suffix}</span>
            </div>
            <div className="rank-track"><i style={{ width: `${(item.count / max) * 100}%` }} /></div>
          </div>
          <span className="rank-share">{percent.format(item.share)}</span>
        </div>
      ))}
    </div>
  );
}

function Podium({ items }: { items: ReportMetrics['deliveryRanking'] }) {
  if (!items.length) return null;
  const order = [1, 0, 2].filter((index) => items[index]);
  return (
    <div className="podium">
      {order.map((rank) => {
        const item = items[rank];
        if (!item) return null;
        return (
          <div className={`podium-person podium-${rank + 1}`} key={`${rank}-${item.name}`}>
            <div className="podium-medal">{rank === 0 ? <Award size={21} /> : `${rank + 1}º`}</div>
            <strong title={item.name}>{item.name}</strong>
            <span>{number.format(item.count)} resultados</span>
            <div className="podium-block"><b>{rank + 1}</b></div>
          </div>
        );
      })}
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ value: number; name?: string; color?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tooltip">
      {label && <span>{label}</span>}
      {payload.map((item, index) => (
        <strong key={`${item.name}-${index}`} style={{ color: item.color || GOLD }}>
          {number.format(item.value)} {item.name}
        </strong>
      ))}
    </div>
  );
}

function BrazilCartogram({ data }: { data: CountItem[] }) {
  const values = new Map(data.map(({ name, count }) => [name, count]));
  const max = Math.max(1, ...data.map(({ count }) => count));
  return (
    <svg className="cartogram brazil-map-svg" viewBox="0 0 480 560" role="img" aria-label="Mapa do Brasil com os estados coloridos conforme as entregas">
      {brazilStates.map(({ uf, path }) => {
        const count = values.get(uf) ?? 0;
        const opacity = count ? 0.22 + (count / max) * 0.7 : 0.16;
        return (
          <path
            className={`brazil-state ${count ? 'brazil-state-active' : ''}`}
            key={uf}
            d={path}
            fill={count ? `rgba(216,180,106,${opacity})` : 'rgba(95,117,146,.22)'}
            stroke={count ? 'rgba(239,211,151,.72)' : 'rgba(151,171,197,.32)'}
            strokeWidth="1.25"
            vectorEffect="non-scaling-stroke"
          >
            <title>{`${uf}: ${number.format(count)} ${count === 1 ? 'entrega' : 'entregas'}`}</title>
          </path>
        );
      })}
    </svg>
  );
}

export function SlideContent({
  index,
  metrics,
  previousMetrics,
  settings,
  companyName = 'AUTO VALE',
}: {
  index: number;
  metrics: ReportMetrics;
  previousMetrics: ReportMetrics | null;
  settings: AppSettings;
  companyName?: string;
}) {
  const period = monthYear(settings.month, settings.year);
  const finalizedEvents =
    metrics.agreements === null ? null : metrics.deliveries + metrics.agreements;
  const dateUnavailable = !metrics.hasDeliveryDateMapping;

  if (index === 0) {
    return (
      <SlideFrame className="cover-slide">
        <div className="cover-topline"><span>RELATÓRIO EXECUTIVO</span><span>{period}</span></div>
        <div className="cover-main">
          <div className="cover-emblem"><span>AV</span></div>
          <p className="cover-company">{companyName}</p>
          <div className="gold-rule" />
          <h1>RELATÓRIO DE<br /><em>DESEMPENHO</em></h1>
          <p className="cover-subtitle">Resultados operacionais · {period}</p>
          <div className="cover-bottom"><span>OPERAÇÃO &amp; PERFORMANCE</span><span>01 — 09</span></div>
        </div>
        <div className="cover-orbit orbit-one" />
        <div className="cover-orbit orbit-two" />
      </SlideFrame>
    );
  }

  if (index === 1) {
    return (
      <SlideFrame>
        <SlideHeading eyebrow="01 / VISÃO GERAL" title="O mês em números" detail={`Indicadores consolidados de ${period}`} />
        {dateUnavailable ? (
          <div className="notice-banner">Selecione a coluna de data de entrega nas configurações para calcular os resultados mensais.</div>
        ) : null}
        <div className="metric-grid">
          <ValueCard label="Entregas no mês" value={dateUnavailable ? '—' : number.format(metrics.deliveries)} note="Registros com data válida no período" icon={TrendingUp} />
          <ValueCard
            label="Eventos finalizados"
            value={finalizedEvents === null ? '—' : number.format(finalizedEvents)}
            note={finalizedEvents === null ? 'Entregas e acordos precisam ser identificados' : 'Entregas + acordos realizados'}
            icon={CheckCircle2}
          />
          <ValueCard label="Acordos realizados" value={metrics.agreements === null ? '—' : number.format(metrics.agreements)} note={metrics.agreements === null ? 'Mapeamento não configurado' : 'Conforme regra configurada'} icon={Sparkles} />
          <ValueCard
            label="Veículos PT"
            value={metrics.ptCount === null ? '—' : number.format(metrics.ptCount)}
            note={metrics.ptCount === null ? 'Mapeamento não configurado' : metrics.ptShare === null ? 'Base total comparável não importada' : `${percent.format(metrics.ptShare)} dos registros importados`}
            icon={ShieldAlert}
          />
          <ValueCard label="Estados atendidos" value={number.format(metrics.statesCount)} note="UFs com entrega no mês" icon={MapPin} />
        </div>
        <div className="overview-footer"><span>Base analisada</span><strong>{number.format(metrics.totalRows)} registros válidos</strong></div>
      </SlideFrame>
    );
  }

  if (index === 2) {
    return (
      <SlideFrame>
        <SlideHeading eyebrow="02 / PRODUTIVIDADE" title="Ranking de entregas" detail="Colaboradores associados às entregas do período" />
        <div className="rank-layout">
          <div className="rank-main">
            <Podium items={metrics.deliveryRanking} />
            <div className="panel rank-panel">
              <div className="panel-label">CLASSIFICAÇÃO GERAL <span>PARTICIPAÇÃO</span></div>
              <RankList items={metrics.deliveryRanking} empty={settings.mapping.deliveryOwner ? 'Nenhum responsável vinculado às entregas deste mês.' : 'Defina a coluna responsável pelas entregas nas configurações.'} />
            </div>
          </div>
          <aside className="rank-aside">
            <div className="aside-kicker">DESTAQUE DO MÊS</div>
            {metrics.deliveryChampion ? (
              <>
                <Award size={27} className="gold-icon" />
                <strong>{metrics.deliveryChampion}</strong>
                <span>{number.format(metrics.deliveryRanking[0]?.count ?? 0)} entregas registradas</span>
              </>
            ) : <p>Dados do responsável não configurados.</p>}
            <div className="aside-divider" />
            <p>A classificação usa exclusivamente o campo definido para responsável pelas entregas.</p>
          </aside>
        </div>
      </SlideFrame>
    );
  }

  if (index === 3) {
    const data = metrics.agreementRanking ?? [];
    return (
      <SlideFrame>
        <SlideHeading eyebrow="03 / ACORDOS" title="Resultados em acordos" detail="Apuração condicionada a campos e valores configurados" />
        {!metrics.hasAgreementMapping ? (
          <div className="unidentified-state">
            <div className="unidentified-icon"><Sparkles size={25} /></div>
            <h3>Dados de acordos não identificados</h3>
            <p>Associe uma coluna de ocorrência, os valores que representam um acordo e o colaborador responsável. COTA PAGA não é tratada como sinônimo de acordo.</p>
          </div>
        ) : (
          <div className="agreement-layout">
            <div className="agreement-summary">
              <span>TOTAL DE ACORDOS</span>
              <strong>{number.format(metrics.agreements ?? 0)}</strong>
              <small>Ocorrências conforme o critério configurado</small>
              <Podium items={data} />
            </div>
            <div className="panel chart-panel">
              <h3>Participação por colaborador</h3>
              {data.length ? (
                <ResponsiveContainer width="100%" height="85%">
                  <BarChart data={data.slice(0, 8)} layout="vertical" margin={{ left: 12, right: 30, top: 10, bottom: 4 }}>
                    <CartesianGrid stroke="#ffffff12" horizontal={false} />
                    <XAxis type="number" hide />
                    <YAxis type="category" dataKey="name" width={95} tick={{ fill: '#aeb8c8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: '#ffffff08' }} />
                    <Bar dataKey="count" name="acordos" fill={GOLD} radius={[0, 5, 5, 0]} barSize={17}>
                      <LabelList dataKey="count" position="right" fill="#e9edf3" fontSize={11} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="empty-state">{metrics.agreementRanking ? 'Nenhum acordo corresponde ao critério configurado.' : 'Associe uma coluna de responsável por acordos para exibir o ranking.'}</div>}
            </div>
          </div>
        )}
      </SlideFrame>
    );
  }

  if (index === 4) {
    const hasPrevious = previousMetrics !== null;
    const datedDeliveries = metrics.deliveriesByDay.reduce((total, item) => total + item.count, 0);
    const change = hasPrevious && previousMetrics.deliveries > 0
      ? (metrics.deliveries - previousMetrics.deliveries) / previousMetrics.deliveries
      : null;
    return (
      <SlideFrame>
        <SlideHeading eyebrow="04 / ENTREGAS" title="Ritmo de entregas" detail={`Distribuição diária e perfil dos veículos · ${period}`} />
        <div className="delivery-hero">
          <div><span>ENTREGAS REGISTRADAS</span><strong>{dateUnavailable ? '—' : number.format(metrics.deliveries)}</strong></div>
          <div className="comparison-badge">
            {hasPrevious && change !== null ? (
              <><span className={change >= 0 ? 'positive' : 'negative'}>{change >= 0 ? '+' : ''}{percent.format(change)}</span><small>vs. mês anterior</small></>
            ) : <><span>—</span><small>{hasPrevious ? 'Sem base comparável' : 'Importe o mês anterior para comparar'}</small></>}
          </div>
        </div>
        <div className="charts-three">
          <div className="panel chart-panel">
            <h3>Evolução diária</h3>
            <p className="daily-chart-subtitle">
              {number.format(datedDeliveries)} com data válida · {number.format(metrics.invalidDeliveryDates)} sem data
            </p>
            {dateUnavailable ? <div className="empty-state">Configure a coluna de data de entrega.</div> : (
              <ResponsiveContainer width="100%" height="86%">
                <LineChart data={metrics.deliveriesByDay} margin={{ left: -20, right: 12, top: 18, bottom: 2 }}>
                  <CartesianGrid stroke="#ffffff12" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: '#8896aa', fontSize: 10 }} axisLine={false} tickLine={false} interval={Math.max(0, Math.floor(metrics.deliveriesByDay.length / 12) - 1)} />
                  <YAxis allowDecimals={false} tick={{ fill: '#8896aa', fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTooltip />} />
                  <Line type="monotone" dataKey="count" name="entregas" stroke={GOLD} strokeWidth={2.5} dot={false} activeDot={{ r: 5, fill: GOLD, stroke: '#08111e', strokeWidth: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="panel chart-panel">
            <h3>Entregas por tipo de veículo</h3>
            {metrics.deliveriesByType.length ? (
              <>
                <ResponsiveContainer width="100%" height="76%">
                  <PieChart>
                    <Pie data={metrics.deliveriesByType} dataKey="count" nameKey="name" innerRadius="58%" outerRadius="82%" paddingAngle={3} stroke="none">
                      {metrics.deliveriesByType.map((item, index) => <Cell key={item.name} fill={COLORS[index % COLORS.length]} />)}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                    <Legend verticalAlign="bottom" height={28} iconType="circle" formatter={(value) => <span className="legend-text">{value}</span>} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center"><strong>{number.format(metrics.deliveries)}</strong><small>entregas</small></div>
              </>
            ) : <div className="empty-state">Sem entregas válidas no período.</div>}
          </div>
          <div className="panel chart-panel office-panel">
            <h3>Top 5 oficinas</h3>
            <p className="office-panel-subtitle">Mais entregas no mês</p>
            {metrics.deliveriesByOffice.length ? (
              <ol className="office-ranking">
                {metrics.deliveriesByOffice.slice(0, 5).map((office, index) => (
                  <li key={office.name}>
                    <span className="office-rank">{String(index + 1).padStart(2, '0')}</span>
                    <div className="office-rank-detail">
                      <div className="office-rank-label"><strong title={office.name}>{office.name}</strong><b>{number.format(office.count)}</b></div>
                      <div className="office-rank-track"><i style={{ width: `${(office.count / metrics.deliveriesByOffice[0].count) * 100}%` }} /></div>
                    </div>
                  </li>
                ))}
              </ol>
            ) : <div className="empty-state">{settings.mapping.office ? 'Nenhuma oficina informada nas entregas válidas.' : 'Associe a coluna OFICINA nas configurações.'}</div>}
          </div>
        </div>
      </SlideFrame>
    );
  }

  if (index === 5) {
    return (
      <SlideFrame>
        <SlideHeading eyebrow="05 / ANÁLISE DE RISCO" title="Veículos PT" detail="Classificação somente pela regra explicitamente configurada" />
        {!metrics.hasPtMapping ? (
          <div className="unidentified-state">
            <div className="unidentified-icon"><ShieldAlert size={25} /></div>
            <h3>Dados de PT não identificados</h3>
            <p>Selecione a coluna que indica perda total e informe quais valores devem ser considerados PT. Nenhum registro é classificado por suposição.</p>
          </div>
        ) : (
          <>
            <div className="pt-summary">
              <div className="pt-total"><span>VEÍCULOS CLASSIFICADOS COMO PT</span><strong>{number.format(metrics.ptCount ?? 0)}</strong></div>
              <div className="pt-share"><span>PARTICIPAÇÃO NA BASE</span><strong>{metrics.ptShare === null ? '—' : percent.format(metrics.ptShare)}</strong><small>{metrics.ptShare === null ? 'Base total comparável não importada' : `sobre ${number.format(metrics.totalRows)} registros válidos importados`}</small></div>
            </div>
            <div className="panel chart-panel pt-chart">
              <h3>Distribuição por estado</h3>
              {metrics.ptByUf.length ? (
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={metrics.ptByUf} margin={{ top: 20, right: 12, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="#ffffff12" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: '#aeb8c8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#8896aa', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="count" name="veículos PT" fill={GOLD} radius={[5, 5, 0, 0]} maxBarSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              ) : <div className="empty-state">Nenhum veículo PT corresponde ao critério configurado.</div>}
            </div>
          </>
        )}
      </SlideFrame>
    );
  }

  if (index === 6) {
    return (
      <SlideFrame>
        <SlideHeading eyebrow="06 / PRESENÇA REGIONAL" title="Entregas por estado" detail="Distribuição das entregas válidas por unidade federativa" />
        {dateUnavailable || !settings.mapping.uf ? (
          <div className="notice-banner">Associe as colunas ENTREGA e UF para compor a distribuição geográfica.</div>
        ) : null}
        <div className="state-layout">
          <div className="panel map-panel">
            <div className="panel-label">MAPA DO BRASIL · MALHAS IBGE <span>VOLUME POR UF</span></div>
            <BrazilCartogram data={metrics.deliveriesByUf} />
            <div className="map-legend">
              <span className="map-legend-item"><i className="map-legend-low" /> Menor volume</span>
              <span className="map-legend-item"><i className="map-legend-high" /> Maior volume</span>
              <span>Fonte: IBGE · mapa estático</span>
            </div>
          </div>
          <div className="state-ranking">
            <div className="panel-label">RANKING DE ESTADOS <span>PARTICIPAÇÃO</span></div>
            {metrics.deliveriesByUf.length ? metrics.deliveriesByUf.slice(0, 10).map((state, index) => (
              <div className="state-rank-row" key={state.name}>
                <span className="state-index">{String(index + 1).padStart(2, '0')}</span>
                <b>{state.name}</b>
                <div className="state-bar"><i style={{ width: `${(state.count / metrics.deliveriesByUf[0].count) * 100}%` }} /></div>
                <strong>{number.format(state.count)}</strong>
                <small>{percent.format(state.count / (metrics.deliveries || 1))}</small>
              </div>
            )) : <div className="empty-state compact">Nenhuma UF identificada nas entregas.</div>}
          </div>
        </div>
      </SlideFrame>
    );
  }

  if (index === 7) {
    return (
      <SlideFrame>
        <SlideHeading eyebrow="07 / MOMENTOS DO MÊS" title="Destaques" detail="Leituras automáticas baseadas nos dados importados e mapeados" />
        <div className="highlights-grid">
          <div className="highlight-card highlight-featured">
            <span>01 / PERFORMANCE</span><Award size={20} />
            <strong>{metrics.deliveryChampion ?? 'Não identificado'}</strong>
            <p>{metrics.deliveryChampion ? `${number.format(metrics.deliveryRanking[0]?.count ?? 0)} entregas registradas no período.` : 'Configure a coluna responsável pelas entregas.'}</p>
            <small>CAMPEÃO EM ENTREGAS</small>
          </div>
          <div className="highlight-card">
            <span>02 / ACORDOS</span><Sparkles size={18} />
            <strong>{metrics.agreementChampion ?? 'Não identificado'}</strong>
            <p>
              {metrics.agreementChampion
                ? `${number.format(metrics.agreementRanking?.[0]?.count ?? 0)} acordos segundo o critério configurado.`
                : metrics.agreements === null
                  ? 'Dados de acordos não identificados.'
                  : 'Volume de acordos importado; responsável não configurado.'}
            </p>
            <small>CAMPEÃO EM ACORDOS</small>
          </div>
          <div className="highlight-card">
            <span>03 / REGIÃO</span><MapPin size={18} />
            <strong>{metrics.topState?.name ?? '—'}</strong>
            <p>{metrics.topState ? `${number.format(metrics.topState.count)} entregas no estado líder.` : 'Sem estado líder identificado.'}</p>
            <small>ESTADO COM MAIS ENTREGAS</small>
          </div>
          <div className="highlight-card">
            <span>04 / PERFIL</span><CarFront size={18} />
            <strong>{metrics.topVehicleType?.name ?? '—'}</strong>
            <p>{metrics.topVehicleType ? `${number.format(metrics.topVehicleType.count)} entregas deste tipo.` : 'Sem tipos de veículo identificados.'}</p>
            <small>TIPO MAIS ATENDIDO</small>
          </div>
          <div className="highlight-total">
            <div><span>VOLUME TOTAL DE ENTREGAS</span><strong>{dateUnavailable ? '—' : number.format(metrics.deliveries)}</strong></div>
            <p>{dateUnavailable ? 'Configure a coluna de data para apurar o período.' : `Registros com entrega válida em ${period}.`}</p>
          </div>
        </div>
      </SlideFrame>
    );
  }

  return (
    <SlideFrame className="closing-slide">
      <div className="closing-mark"><div className="cover-emblem"><span>AV</span></div><b>{companyName}</b></div>
      <div className="closing-message">
        <span>ENCERRAMENTO · {period}</span>
        <h2>Resultados que<br /><em>movem caminhos.</em></h2>
        <p>Obrigado por fazer parte de mais um ciclo de evolução.</p>
      </div>
      <div className="closing-summary">
        <div><span>ENTREGAS</span><strong>{dateUnavailable ? '—' : number.format(metrics.deliveries)}</strong></div>
        <div><span>ESTADOS</span><strong>{number.format(metrics.statesCount)}</strong></div>
        <div><span>ACORDOS</span><strong>{metrics.agreements === null ? '—' : number.format(metrics.agreements)}</strong></div>
      </div>
      <div className="closing-footer"><span>APRESENTAÇÃO DE RESULTADOS</span><span>{period}</span></div>
    </SlideFrame>
  );
}

export function AnimatedSlide({ children, slideKey }: { children: ReactNode; slideKey: number }) {
  return (
    <motion.div
      className="animated-slide"
      key={slideKey}
      initial={{ opacity: 0, y: 9, scale: 0.995 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -7, scale: 0.995 }}
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
