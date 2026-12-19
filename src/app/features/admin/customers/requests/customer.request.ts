export interface CustomerRequest {
  readonly fullName: string;
  readonly phone: string;
  readonly email: string | null;
  readonly notes: string | null;
}
