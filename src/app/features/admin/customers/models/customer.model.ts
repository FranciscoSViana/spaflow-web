export interface Customer {
  readonly id: string;
  readonly recordNumber: string;
  readonly fullName: string;
  readonly phone: string;
  readonly email: string | null;
  readonly notes: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CustomerPage {
  readonly content: readonly Customer[];
  readonly number: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}
