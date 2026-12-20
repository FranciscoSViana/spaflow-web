import { TENANT_PERMISSIONS as P, TenantPermissionCode } from '../../../../core/auth/constants/tenant-permissions.constants';

export type DashboardReportArea = 'operational' | 'financial' | 'performance';
export type DashboardReportKind = 'bookingTrend' | 'occupancy' | 'financialSummary' | 'financialTrend' |
  'receivables' | 'paymentMethods' | 'serviceRevenue' | 'professionalRevenue' |
  'servicePerformance' | 'professionalPerformance' | 'customers' | 'demand';
export type DashboardGranularity = 'DAY' | 'WEEK' | 'MONTH';
export type DashboardValueFormat = 'count' | 'decimal' | 'percent' | 'money' | 'text';
export interface DashboardReportQuery {
  readonly from: string;
  readonly to: string;
  readonly granularity: DashboardGranularity;
}
export interface DashboardReportDefinition {
  readonly kind: DashboardReportKind;
  readonly area: DashboardReportArea;
  readonly path: string;
  readonly label: string;
  readonly permission: TenantPermissionCode;
  readonly dated: boolean;
  readonly trend: boolean;
}
export const DASHBOARD_REPORTS: readonly DashboardReportDefinition[] = [
  {kind:'bookingTrend',area:'operational',path:'/bookings/trend',label:'Evolução de agendamentos',permission:P.DASHBOARD_OPERATIONAL_READ,dated:true,trend:true},
  {kind:'occupancy',area:'operational',path:'/occupancy',label:'Ocupação da agenda',permission:P.DASHBOARD_OPERATIONAL_READ,dated:true,trend:false},
  {kind:'financialSummary',area:'financial',path:'/financial',label:'Resumo financeiro',permission:P.DASHBOARD_FINANCIAL_READ,dated:true,trend:false},
  {kind:'financialTrend',area:'financial',path:'/financial/trend',label:'Evolução financeira',permission:P.DASHBOARD_FINANCIAL_READ,dated:true,trend:true},
  {kind:'receivables',area:'financial',path:'/financial/receivables',label:'Carteira de recebíveis',permission:P.DASHBOARD_FINANCIAL_READ,dated:false,trend:false},
  {kind:'paymentMethods',area:'financial',path:'/financial/payment-methods',label:'Meios de pagamento',permission:P.DASHBOARD_FINANCIAL_READ,dated:true,trend:false},
  {kind:'serviceRevenue',area:'financial',path:'/financial/services',label:'Receita por serviço',permission:P.DASHBOARD_FINANCIAL_READ,dated:true,trend:false},
  {kind:'professionalRevenue',area:'financial',path:'/financial/professionals',label:'Receita por profissional',permission:P.DASHBOARD_FINANCIAL_READ,dated:true,trend:false},
  {kind:'servicePerformance',area:'performance',path:'/services/performance',label:'Desempenho de serviços',permission:P.DASHBOARD_PERFORMANCE_READ,dated:true,trend:false},
  {kind:'professionalPerformance',area:'performance',path:'/professionals/performance',label:'Desempenho de profissionais',permission:P.DASHBOARD_PERFORMANCE_READ,dated:true,trend:false},
  {kind:'customers',area:'performance',path:'/customers/summary',label:'Indicadores de clientes',permission:P.DASHBOARD_PERFORMANCE_READ,dated:true,trend:false},
  {kind:'demand',area:'performance',path:'/bookings/demand',label:'Demanda por dia e horário',permission:P.DASHBOARD_PERFORMANCE_READ,dated:true,trend:false}
];
export interface DashboardReportCell {
  readonly value: number | string | null;
  readonly format: DashboardValueFormat;
}
export interface DashboardReportMetric extends DashboardReportCell {
  readonly label: string;
}
export interface DashboardReportView {
  readonly kind: DashboardReportKind;
  readonly from: string | null;
  readonly to: string | null;
  readonly timezone: string | null;
  readonly generatedAt: string;
  readonly basis: string | null;
  readonly metrics: readonly DashboardReportMetric[];
  readonly columns: readonly string[];
  readonly rows: readonly (readonly DashboardReportCell[])[];
}
export function dashboardReportDefinition(kind: DashboardReportKind): DashboardReportDefinition {
  const result = DASHBOARD_REPORTS.find(item => item.kind === kind);
  if (!result) throw new Error('Relatório inválido.');
  return result;
}
