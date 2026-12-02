/** Representación del contrato REST; las fechas son días calendario ISO. */
export interface FinancialProduct {
  id: string;
  name: string;
  description: string;
  logo: string;
  date_release: string;
  date_revision: string;
}
export type ProductField = keyof FinancialProduct;
