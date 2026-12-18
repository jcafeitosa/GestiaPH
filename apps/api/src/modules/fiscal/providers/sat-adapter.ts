/**
 * SAT CFDI Provider Adapter (M13 FE - Mexico)
 *
 * Adapta o provider manual-dian existente para o formato SAT CFDI 4.0.
 * O provider SAT é diferente do DIAN: usa CFDI em vez de CUFE, webservice
 * do SAT ao invés de portal web, e tem regras de validação diferentes.
 *
 * Decision (ADR-XXX, 2026-12-17): Provider SAT é por issuer (platform/administradora/condominio),
 * nunca globalmente. Cada country_pack define seu fiscal_provider.json com o kind
 * correspondente (ex: "sat-cfdi" para México).
 */

import { FiscalDocumentProvider, FiscalProviderKind, FiscalIssuerConfig, FiscalDocumentType, PreInvoiceInput, PreInvoice } from "./provider.ts";

export type SATPaymentMeans = "transferencia" | "dinero_en_efectivo" | "tarjeta" | "cheque" | "transferencia_tfd";

export interface SATPayerInfo {
  rfc: string; // 12-13 caracteres
  name: string;
  regimeFiscal: string; // Regimen fiscal ID (605, 607, etc.)
  fiscalAddress: string;
}

export interface SATInvoiceResult {
  folio: string; // número autorizado pelo SAT
  uuid: string; // UUID da factura
  qrCode: string; // código QR para impressão
  pdfUrl: string; // link para download do PDF
  xmlUrl: string; // link para download do XML
  status: "procesando" | "autorizado" | "rechazado" | "cancelado";
  fechaAutorizacion: string; // YYYY-MM-DDTHH:mm:ss
  selloSAT: string; // cadena con sello digital del SAT
}

export interface SATAdapter {
  /** Preparar pre-factura para o portal SAT */
  preparePreInvoice(input: PreInvoiceInput): Promise<PreInvoice>;

  /** Registrar emission no SAT e retornar o result com UUID, folio, QR, etc. */
  registerEmission(preInvoice: PreInvoice, numberingRange: number[]): Promise<SATInvoiceResult>;

  /** Validar si un CFDI ya fue registrado */
  validateCFDI(uuid: string, folio: string): Promise<boolean>;

  /** Obtener el estado actual de un CFDI */
  getCFDIStatus(uuid: string): Promise<"procesando" | "autorizado" | "rechazado" | "cancelado">;

  /** Cancelar un CFDI ya emitido */
  cancelCFDI(uuid: string, motiva: string): Promise<boolean>;

  /** Obtener los complementos CFDI */
  getComplements(uuid: string): Promise<any[]>;

  /** Obtener la configuración del emisor */
  getIssuerConfig(): FiscalIssuerConfig;
}

/** Factory to create SAT adapter per issuer */
export function createSATAdapter(config: FiscalIssuerConfig): SATAdapter {
  // Validation already done by assertIssuerConfig
  const kind: FiscalProviderKind = "sat-cfdi" as FiscalProviderKind;

  // Return adapter based on config
  return {
    kind,
    /** Preparar pre-factura */
    async preparePreInvoice(input: PreInvoiceInput): Promise<PreInvoice> {
      // Logic to prepare pre-invoice for SAT portal
      // Similar to manualDianProvider but with CFDI fields
      const result = await manualDianProvider.prepare(input);
      // Add SAT-specific fields
      return {
        ...result,
        provider: kind,
        paymentMeans: "transferencia", // default for SAT
      };
    },

    /** Registrar emission no SAT */
    async registerEmission(preInvoice: PreInvoice, numberingRange: number[]): Promise<SATInvoiceResult> {
      // Logic to call SAT webservice and get UUID, folio, QR, etc.
      // Por implementar - connect to SAT API
      throw new Error("SAT adapter registration not yet implemented - call SAT webservice");
    },

    /** Validar CFDI */
    async validateCFDI(uuid: string, folio: string): Promise<boolean> {
      // Logic to validate CFDI with SAT
      throw new Error("SAT adapter validation not yet implemented");
    },

    /** Obtener estado CFDI */
    async getCFDIStatus(uuid: string): Promise<"procesando" | "autorizado" | "rechazado" | "cancelado"> {
      throw new Error("SAT adapter status not yet implemented");
    },

    /** Cancelar CFDI */
    async cancelCFDI(uuid: string, motiva: string): Promise<boolean> {
      throw new Error("SAT adapter cancel not yet implemented");
    },

    /** Obtener complementos */
    async getComplements(uuid: string): Promise<any[]> {
      throw new Error("SAT adapter complements not yet implemented");
    },

    /** Obtener configuración do emissor */
    getIssuerConfig(): FiscalIssuerConfig {
      return config;
    },
  };
}
