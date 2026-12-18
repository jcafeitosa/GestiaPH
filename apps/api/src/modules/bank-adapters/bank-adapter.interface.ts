/**
 * BankStatementProvider interface for fetching and parsing bank statements.
 * Country-specific implementations should implement this interface.
 *
 * Decision (ADR-XXX, 2026-12-17): Bank statement providers are country-pack
 * dependent. Each country_pack/<COUNTRY_CODE>/bank_providers.json declares
 * which banks are supported and their API configs. The actual adapter
 * implementations live in each country's context or in a shared module.
 *
 * Pattern: country-pack-agnostic interface + country-specific implementations.
 */

export interface Statement {
  statementId: string;
  bankId: string;
  copropertyId: string;
  statementDate: string; // YYYY-MM-DD
  openingBalance: number; // minor units
  closingBalance: number; // minor units
  transactions: Transaction[];
  statementType: 'opening' | 'closing' | 'periodic' | 'salary' | 'retention';
  generatedAt: string; // ISO-8601
}

export interface Transaction {
  transactionId: string;
  date: string; // YYYY-MM-DD
  description: string;
  amount: number; // minor units (positive = debit, negative = credit or vice-versa per bank)
  type: 'debit' | 'credit' | 'transfer' | 'fee' | 'interest';
  category: string; // optional: 'salary', 'retention', 'service', etc.
  reference?: string; // check number, reference number, etc.
  balanceAfter: number; // optional
}

export interface BankStatementProvider {
  /** Fetch raw statements from the bank API for a given date range */
  fetchStatements(
    copropertyId: string,
    startDate: string, // YYYY-MM-DD
    endDate: string,   // YYYY-MM-DD
    bankId?: string
  ): Promise<Statement[]>;

  /** Parse a raw statement in the given format into the normalized Statement format */
  parseStatement(
    rawStatement: string,
    format: 'norma43' | 'mt940' | 'ofx'
  ): Statement[];

  /** Get the formats supported by this provider */
  getSupportedFormats(): ('norma43' | 'mt940' | 'ofx')[];

  /** Validate that a bankId is valid for this coproperty/tenant */
  validateBankId(bankId: string, copropertyId: string): Promise<boolean>;

  /** Get the bank provider config from country pack */
  getProviderConfig(bankId: string): any;
}
