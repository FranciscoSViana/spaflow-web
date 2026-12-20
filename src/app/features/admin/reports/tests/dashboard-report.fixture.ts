import { DashboardReportKind,DashboardReportQuery } from '../models/dashboard-report.model';

export const REPORT_QUERY:DashboardReportQuery={from:'2026-12-19',to:'2026-12-19',granularity:'DAY'};
export const REPORT_ID='12345678-1234-4234-8234-123456789abc';
export const REPORT_DATE='2026-12-19T12:00:00Z';
export function reportFixture(kind:DashboardReportKind,query:DashboardReportQuery=REPORT_QUERY):Record<string,unknown>{
  const period={from:query.from,to:query.to,timezone:'America/Sao_Paulo',generatedAt:REPORT_DATE};
  const filters={professionalId:null,serviceId:null};
  const bookings={total:2,pendingConfirmation:0,confirmed:1,completed:1,cancelled:0,noShow:0,expired:0};
  const rates={completionRate:50,cancellationRate:0,noShowRate:0};
  const money={grossReceipts:20,customerRefunds:10,netReceipts:10,paidExpenses:35,expenseReversals:0,netExpenses:35,totalInflows:20,totalOutflows:45,netCashFlow:-25};
  const cash={currency:'BRL',accountingBasis:'CASH'};
  const capacity={grossCapacityMinutes:60,blockedMinutes:0,netCapacityMinutes:60,reservedMinutes:0,completedMinutes:30,occupiedMinutes:30,freeMinutes:30,occupancyRate:50};
  const revenue={grossReceipts:20,refunds:10,netReceipts:10,paymentCount:1,refundCount:1,paidAppointments:1,averageReceivedTicket:20};
  const payments={paymentCount:1,refundCount:1,grossReceipts:20,refunds:10,netReceipts:10,averagePaymentAmount:20,grossReceiptShare:100};
  switch(kind){
    case 'bookingTrend': return {...period,...filters,granularity:query.granularity,points:[{from:query.from,to:query.to,...bookings}]};
    case 'occupancy':return {...period,professionalId:null,capacityBasis:'CURRENT_SCHEDULE_PROJECTION',professionalCount:1,totals:capacity,professionals:[{professionalId:REPORT_ID,metrics:capacity}]};
    case 'financialSummary':return {...period,...cash,financial:money};
    case 'financialTrend':return {...period,...cash,granularity:query.granularity,points:[{from:query.from,to:query.to,...money}]};
    case 'receivables':return {generatedAt:REPORT_DATE,currency:'BRL',balanceBasis:'CURRENT_NON_CANCELLED_RECEIVABLES',totalCount:1,openCount:1,partiallyPaidCount:0,paidCount:0,cancelledCount:0,outstandingCount:1,originalAmount:50,discountAmount:0,netContractedAmount:50,grossPaidAmount:0,refundedAmount:0,netPaidAmount:0,outstandingAmount:50};
    case 'paymentMethods':return {...period,currency:'BRL',grossReceipts:20,refunds:10,netReceipts:10,methods:[{method:'PIX',...payments}]};
    case 'serviceRevenue':case 'professionalRevenue':return {...period,...cash,...filters,dimension:kind==='serviceRevenue'?'SERVICE':'PROFESSIONAL',itemCount:1,totals:revenue,items:[{id:REPORT_ID,name:'Ana Oliveira',metrics:revenue}]};
    case 'servicePerformance':case 'professionalPerformance':return {...period,...filters,itemCount:1,items:[{id:REPORT_ID,name:'Ana Oliveira',completedMinutes:60,bookings:{...bookings,...rates}}]};
    case 'customers':return {...period,registeredCustomers:2,bookedCustomers:2,attendedCustomers:1,newCustomers:1,returningCustomers:0,completedAppointments:1,returningCustomerRate:0,averageCompletedAppointments:1};
    case 'demand':return {...period,...filters,totalBookings:2,items:[{dayOfWeek:'SATURDAY',isoDayOfWeek:6,hour:9,bookings:{...bookings,...rates}}]};
  }
}
