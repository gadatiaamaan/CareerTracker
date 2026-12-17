import { request } from './client';

export interface Company {
  id: number;
  companyName: string;
  about: string | null;
}

export interface CompanyRequest {
  companyName: string;
  about?: string;
}

export function getCompanies(): Promise<Company[]> {
  return request('/companies', { errorMessage: 'Failed to fetch companies' });
}

export function createCompany(data: CompanyRequest): Promise<Company> {
  return request('/companies', { method: 'POST', body: data, errorMessage: 'Failed to create company' });
}

export function updateCompany(id: number, data: CompanyRequest): Promise<Company> {
  return request(`/companies/${id}`, { method: 'PUT', body: data, errorMessage: 'Failed to update company' });
}

export function deleteCompany(id: number): Promise<void> {
  return request(`/companies/${id}`, { method: 'DELETE', errorMessage: 'Failed to delete company' });
}

export interface CompanyAutofill {
  companyName: string | null;
  about: string | null;
}

/** Reads a company's website with AI to prefill the Add Company form. Nothing is saved. */
export function autofillCompany(url: string): Promise<CompanyAutofill> {
  return request('/companies/autofill', {
    method: 'POST',
    body: { url },
    errorMessage: 'Could not read that website',
  });
}
