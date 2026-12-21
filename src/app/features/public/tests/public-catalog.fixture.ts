import { PublicProfessional, PublicService, PublicTenant } from '../models/public-catalog.model';
export const SERVICE_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_SERVICE_ID = '22222222-2222-4222-8222-222222222222';
export const PROFESSIONAL_ID = '33333333-3333-4333-8333-333333333333';
export const TENANT: PublicTenant = { slug:'spa-da-lu', publicName:'Spa da Lu', logoUrl:null,
  primaryColor:null, secondaryColor:null, timezone:'America/Sao_Paulo' };
export const SERVICE: PublicService = { id:SERVICE_ID, name:'Massagem Relaxante', description:'Cuidado e relaxamento',
  category:'Massagens', durationMinutes:60, price:180 };
export const PROFESSIONAL: PublicProfessional = { id:PROFESSIONAL_ID, fullName:'Ana Oliveira', biography:null,
  serviceId:SERVICE_ID, durationMinutes:60, price:180 };
