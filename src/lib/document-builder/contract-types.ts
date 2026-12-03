import type { TemplateId } from "@/lib/documents/catalog";
import type {
  OverlayPageTarget,
  PageOrientation,
  SignatureRole,
} from "./schema";
import type { TemplateVariableKey } from "./variables";

export const SIGNATURE_ROLE_LABELS: Record<SignatureRole, string> = {
  formateur: "Formateur",
  participant: "Stagiaire / Participant",
  responsable: "Responsable pédagogique",
  organisme: "Direction / Organisme",
  libre: "Signature libre",
};

export type ContractSeverity = "required" | "recommended";

export interface TemplateSignatureRequirement {
  readonly id: string;
  readonly label: string;
  readonly acceptedRoles: readonly SignatureRole[];
  readonly severity: ContractSeverity;
  readonly defaultBlock: {
    readonly role: SignatureRole;
    readonly label: string;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    readonly showMetadata?: boolean;
    readonly fontSize?: number;
    readonly pageTarget?: OverlayPageTarget;
  };
}

export interface TemplateVariableRequirement {
  readonly id: string;
  readonly key: TemplateVariableKey;
  readonly altKeys?: readonly TemplateVariableKey[];
  readonly label: string;
  readonly severity: ContractSeverity;
}

export interface TemplateContract {
  readonly templateId: TemplateId;
  readonly orientation: PageOrientation;
  readonly multiPage: boolean;
  readonly electronicSignature: boolean;
  readonly signatures: readonly TemplateSignatureRequirement[];
  readonly variables: readonly TemplateVariableRequirement[];
}

export interface ContractSignatureStatus {
  requirement: TemplateSignatureRequirement;
  satisfied: boolean;
  blocking: boolean;
}

export interface ContractVariableStatus {
  requirement: TemplateVariableRequirement;
  satisfied: boolean;
  blocking: boolean;
}

export interface ContractIssue {
  id: string;
  kind: "signature" | "variable";
  label: string;
  severity: ContractSeverity;
  blocking: boolean;
}

export interface ContractEvaluationResult {
  contract: TemplateContract | null;
  signatures: ContractSignatureStatus[];
  variables: ContractVariableStatus[];
  blockingErrors: ContractIssue[];
  warnings: ContractIssue[];
  isValidForSave: boolean;
}
