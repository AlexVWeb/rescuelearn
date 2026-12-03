import type { TemplateId } from "@/lib/documents/catalog";
import {
  SHARED_TEMPLATE_KEY,
  type CanvasBlock,
  type DocumentTemplateKey,
  type SharedBrandingLayout,
  type SignatureRole,
  type StoredTemplateLayout,
} from "./schema";
import { extractVariableTokens } from "./variables";
import { resolveEffectiveChrome } from "./defaults";
import { TEMPLATE_CONTRACTS } from "./contract-definitions";
import type {
  ContractEvaluationResult,
  ContractIssue,
  ContractSignatureStatus,
  ContractVariableStatus,
  TemplateContract,
} from "./contract-types";

export {
  SIGNATURE_ROLE_LABELS,
  type ContractSeverity,
  type TemplateSignatureRequirement,
  type TemplateVariableRequirement,
  type TemplateContract,
  type ContractSignatureStatus,
  type ContractVariableStatus,
  type ContractIssue,
  type ContractEvaluationResult,
} from "./contract-types";
export { TEMPLATE_CONTRACTS } from "./contract-definitions";

export function getTemplateContract(
  key: DocumentTemplateKey
): TemplateContract | null {
  if (key === SHARED_TEMPLATE_KEY) return null;
  return TEMPLATE_CONTRACTS[key] ?? null;
}

function collectVisibleBlocks(
  key: TemplateId,
  layout: StoredTemplateLayout,
  sharedBranding?: SharedBrandingLayout | null
): CanvasBlock[] {
  if (layout.kind === "full-page") {
    return layout.blocks.filter((b) => b.visible !== false);
  }
  if (layout.kind === "chrome-override") {
    const resolved = resolveEffectiveChrome(sharedBranding, layout, key);
    return [
      ...resolved.header.blocks,
      ...resolved.footer.blocks,
      ...resolved.overlay,
    ].filter((b) => b.visible !== false);
  }
  return [...layout.header.blocks, ...layout.footer.blocks].filter(
    (b) => b.visible !== false
  );
}

function collectUsedVariables(blocks: readonly CanvasBlock[]): Set<string> {
  const tokens = new Set<string>();
  for (const block of blocks) {
    let text = "";
    if (block.type === "heading" || block.type === "text") {
      text = block.content;
    } else if (block.type === "signature") {
      text = block.label;
    }
    if (text) {
      for (const token of extractVariableTokens(text)) {
        tokens.add(token);
      }
    }
  }
  return tokens;
}

export function evaluateTemplateContract(
  key: DocumentTemplateKey,
  layout: StoredTemplateLayout,
  sharedBranding?: SharedBrandingLayout | null
): ContractEvaluationResult {
  const contract = getTemplateContract(key);
  if (!contract || key === SHARED_TEMPLATE_KEY) {
    return {
      contract: null,
      signatures: [],
      variables: [],
      blockingErrors: [],
      warnings: [],
      isValidForSave: true,
    };
  }

  const visibleBlocks = collectVisibleBlocks(key, layout, sharedBranding);
  const signatureRoles = new Set<SignatureRole>(
    visibleBlocks
      .filter(
        (b): b is Extract<CanvasBlock, { type: "signature" }> =>
          b.type === "signature"
      )
      .map((b) => b.role ?? "formateur")
  );
  const usedVariables = collectUsedVariables(visibleBlocks);

  const blockingErrors: ContractIssue[] = [];
  const warnings: ContractIssue[] = [];

  const signatures: ContractSignatureStatus[] = contract.signatures.map(
    (requirement) => {
      const satisfied = requirement.acceptedRoles.some((role) =>
        signatureRoles.has(role)
      );
      const blocking =
        !satisfied &&
        contract.electronicSignature &&
        requirement.severity === "required";

      if (!satisfied) {
        const issue: ContractIssue = {
          id: requirement.id,
          kind: "signature",
          label: requirement.label,
          severity: requirement.severity,
          blocking,
        };
        if (blocking) {
          blockingErrors.push(issue);
        } else {
          warnings.push(issue);
        }
      }
      return { requirement, satisfied, blocking };
    }
  );

  const variables: ContractVariableStatus[] = contract.variables.map(
    (requirement) => {
      const candidateKeys = [requirement.key, ...(requirement.altKeys ?? [])];
      const satisfied = candidateKeys.some((k) => usedVariables.has(k));
      const blocking =
        !satisfied &&
        contract.electronicSignature &&
        requirement.severity === "required";

      if (!satisfied) {
        const issue: ContractIssue = {
          id: requirement.id,
          kind: "variable",
          label: requirement.label,
          severity: requirement.severity,
          blocking,
        };
        if (blocking) {
          blockingErrors.push(issue);
        } else {
          warnings.push(issue);
        }
      }
      return { requirement, satisfied, blocking };
    }
  );

  return {
    contract,
    signatures,
    variables,
    blockingErrors,
    warnings,
    isValidForSave: blockingErrors.length === 0,
  };
}
