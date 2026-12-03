import { Suspense } from "react";
import {
  getSessionDetails,
  getAllTrainees,
  getFormateur,
  getMonOrganisme,
  getAssignableFormateurs,
  getAttestationSigning,
  getSessionEvaluations,
  getSessionWelcome,
  getSessionReadiness,
} from "../../actions";
import { toPdfFormateur } from "../../lib/formateurs";
import { getLogoAsBase64 } from "@/lib/organisme-logo";
import { isModuleActive } from "@/lib/organisme-modules/service";
import {
  buildOrganismeTemplateVariables,
  getOrganismeTemplatesData,
} from "@/lib/document-builder/service";
import type { OrganismeTemplatesClientData } from "@/lib/document-builder/runtime";
import type { DocumentOrganisme } from "@/lib/documents/registry";
import { notFound } from "next/navigation";
import { SessionWorkspace } from "../components/session-workspace";
import { SessionDetailSkeleton } from "../components/session-detail-skeleton";
import {
  TrainingSession,
  Slot,
  Inscription,
  SessionDocument,
} from "../../types";

export default async function SessionDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let session;
  let allTrainees;
  let formateur;
  let assignableFormateurs;
  let attestationSigning;
  let evaluations;
  let welcome;
  let readiness;
  let evaluationActive = false;
  let organismeLogoBase64: string | null = null;
  let documentOrganisme: DocumentOrganisme | null = null;
  let documentTemplates: OrganismeTemplatesClientData | undefined;
  try {
    [
      session,
      allTrainees,
      formateur,
      assignableFormateurs,
      attestationSigning,
      evaluations,
      welcome,
      readiness,
    ] = await Promise.all([
      getSessionDetails(id),
      getAllTrainees(),
      getFormateur(),
      getAssignableFormateurs(),
      getAttestationSigning(id),
      getSessionEvaluations(id),
      getSessionWelcome(id),
      getSessionReadiness(id),
    ]);
    formateur = toPdfFormateur(
      session.formateurs.map((f) => f.user),
      formateur
    );
    const [evalActive, organisme, loadedTemplates] = await Promise.all([
      isModuleActive(session.organismeId, "evaluation"),
      getMonOrganisme(),
      getOrganismeTemplatesData(session.organismeId, {
        assetsBase64Mode: "referenced",
      }),
    ]);
    evaluationActive = evalActive;
    if (organisme) {
      documentOrganisme = {
        name: organisme.name,
        city: organisme.city,
        federation: organisme.federation,
        federationName: organisme.federationName,
        documentHeader: organisme.documentHeader,
      };
      documentTemplates = {
        shared: loadedTemplates.shared,
        templates: loadedTemplates.templates,
        assets: loadedTemplates.assets,
        assetsBase64: loadedTemplates.assetsBase64,
        organismeVariables: buildOrganismeTemplateVariables(organisme),
      };
    }
    if (organisme?.logo) {
      organismeLogoBase64 = await getLogoAsBase64(organisme.logo);
    }
  } catch {
    return notFound();
  }
  if (!documentOrganisme) return notFound();

  return (
    <Suspense fallback={<SessionDetailSkeleton />}>
      <SessionWorkspace
        session={
          session as TrainingSession & {
            slots: Slot[];
            inscriptions: Inscription[];
            documents: SessionDocument[];
          }
        }
        allTrainees={allTrainees}
        formateur={formateur ?? { lastName: null, firstName: null }}
        assignableFormateurs={assignableFormateurs}
        attestationSigning={attestationSigning}
        evaluations={evaluations}
        welcome={welcome}
        readiness={readiness}
        hiddenSections={evaluationActive ? [] : ["evaluations"]}
        organismeLogoBase64={organismeLogoBase64}
        organisme={documentOrganisme}
        documentTemplates={documentTemplates}
      />
    </Suspense>
  );
}
