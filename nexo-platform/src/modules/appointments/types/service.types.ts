import type { BaseEntity } from '@/shared/types';

/** Moneda en la que está evaluado el precio del servicio. */
export type ServiceCurrency = 'CUP' | 'USD';

export interface Service extends BaseEntity {
  tenant_id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  /** Precio en centavos de la moneda indicada en `currency`. */
  price: number;
  currency: ServiceCurrency;
  color: string;
  category_id: string;
  image_url: string | null;
  is_active: boolean;
  sort_order: number;
  max_participants: number;
  requires_approval: boolean;
  category_name?: string;
}

export interface CreateServiceDTO {
  name: string;
  description?: string;
  duration_minutes: number;
  /** Precio en centavos de la moneda indicada en `currency`. */
  price: number;
  currency?: ServiceCurrency;
  color?: string;
  category_id: string;
  image_url?: string;
  max_participants?: number;
  requires_approval?: boolean;
}

export type UpdateServiceDTO = Partial<CreateServiceDTO>;
