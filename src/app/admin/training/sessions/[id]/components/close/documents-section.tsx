"use client";
import { logger } from "@/lib/logger";

import { useState } from "react";
import { toast } from "sonner";
import {
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  FileDown,
  Files,
  FileText,
  Loader2,
  ScrollText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  generateAttestationPDF,
  generateAllAttestationsPDF,
} from "../../../../lib/pdf-attestation-fin-formation-psc-export";
import {
  generateFicheEvaluationPDF,
  generateAllFichesEvaluationPDF,
} from "../../../../lib/pdf-fiche-evaluation-formative-PSC";
import { downloadFisePDF, downloadAllFisePDF } from "../../../../lib/pdf-fise";
import { downloadPvPDF } from "@/lib/documents/croix-blanche/pdf-pv";
import { generateEmargementPDF } from "../../../../lib/pdf-emargement";
import { downloadQuizBilanPDF } from "../../../../lib/pdf-quiz-bilan";
import type {
  Inscription,
  SessionFormateurUser,
  Slot,
} from "../../../../types";
import type { AttestationSigning } from "@/app/admin/training/actions";
import type { SessionPracticeData } from "@/lib/training/practice-schemas";
import type { SessionQuizData } from "@/lib/training/quiz-schemas";
import { AttestationsPublication } from "./attestations-publication";
import {
  availableDocuments,
  documentHeaderLines,
  type DocumentKey,
  type DocumentOrganisme,
} from "@/lib/documents/registry";
import {
  buildSessionTemplateVariables,
  fiseTemplateIdForSessionType,
  grilleTemplateIdForSessionType,
  resolveEffectiveChromeForRender,
  resolveEffectiveFullPageForRender,
  type OrganismeTemplatesClientData,
} from "@/lib/document-builder/runtime";

interface DocumentsSectionProps {
  session: {
    id: string;
    attestationsPublishedAt: Date | null;
    title: string;
    type: string;
    location: string;
    startDate: Date | null;
    endDate?: Date | null;
    slots: Slot[];
    isFC?: boolean;
    status?: string;
  };
  inscriptions: Inscription[];
  formateur: { lastName: string | null; firstName: string | null };
  assignedFormateurs?: SessionFormateurUser[];
  signing: AttestationSigning;
  equipePedagogique?: string[];
  responsablePedagogique?: string;
  organismeLogoBase64?: string | null;
  organisme: DocumentOrganisme;
  documentTemplates?: OrganismeTemplatesClientData;
  practiceData?: SessionPracticeData;
  quizData?: SessionQuizData;
}

export function DocumentsSection({
  session,
  inscriptions,
  formateur,
  assignedFormateurs,
  signing,
  equipePedagogique,
  responsablePedagogique,
  organismeLogoBase64,
  organisme,
  documentTemplates,
  practiceData,
  quizData,
}: DocumentsSectionProps) {
  // PDF en cours de génération : clé du document ou id d'une inscription
  const [generating, setGenerating] = useState<string | null>(null);

  const isPSC = session.type === "PSC";
  const withResult = inscriptions.filter((i) => !!i.attestationResult);
  const empty = inscriptions.length === 0;
  // Signées : on sert les PDF figés, jamais un nouveau rendu
  const signedIds = new Set(signing.signature?.inscriptionIds ?? []);
  const signedUrl = (inscriptionId?: string) =>
    `/api/admin/attestations/${session.id}${inscriptionId ? `?inscription=${inscriptionId}` : ""}`;

  async function generate(key: string, fn: () => unknown) {
    setGenerating(key);
    try {
      await fn();
    } catch (e) {
      logger.error(e);
      toast.error("Erreur lors de la génération du document");
    } finally {
      setGenerating(null);
    }
  }

  const headerLines = documentHeaderLines(organisme);
  const templateAssets = documentTemplates?.assetsBase64;
  const fiseTemplateConfig = resolveEffectiveChromeForRender(
    documentTemplates,
    fiseTemplateIdForSessionType(session.type)
  );
  const grilleTemplateId = grilleTemplateIdForSessionType(session.type);
  const grilleTemplateConfig = grilleTemplateId
    ? resolveEffectiveChromeForRender(documentTemplates, grilleTemplateId)
    : undefined;
  const pvTemplateConfig = resolveEffectiveChromeForRender(
    documentTemplates,
    "pv"
  );
  const ficheFormativeTemplateConfig = resolveEffectiveChromeForRender(
    documentTemplates,
    "fiche-formative"
  );
  const emargementTemplateConfig = resolveEffectiveChromeForRender(
    documentTemplates,
    "emargement"
  );
  const attestationTemplateLayout = resolveEffectiveFullPageForRender(
    documentTemplates,
    "attestation"
  );
  const orgVars = documentTemplates?.organismeVariables ?? {
    "organisme.name": organisme.name,
    "organisme.city": organisme.city?.trim() ?? "",
    "organisme.headerText": headerLines.join("\n"),
  };
  const attestationTemplateOptions = attestationTemplateLayout
    ? {
        templateLayout: attestationTemplateLayout,
        logoBase64: organismeLogoBase64,
        templateAssets,
        organismeVariables: orgVars,
      }
    : undefined;
  const sessionTemplateVariables = buildSessionTemplateVariables(
    orgVars,
    session,
    formateur,
    { equipePedagogique, responsablePedagogique }
  );

  function downloadPv() {
    const times = session.slots.map((s) => new Date(s.date).getTime());
    const pvSession = {
      ...session,
      endDate: times.length > 0 ? new Date(Math.max(...times)) : null,
    };
    return downloadPvPDF({
      session: pvSession,
      inscriptions,
      formateur,
      headerLines,
      organismeLogoBase64,
      templateConfig: pvTemplateConfig,
      templateAssets,
      templateVariables: buildSessionTemplateVariables(
        orgVars,
        pvSession,
        formateur,
        { equipePedagogique, responsablePedagogique }
      ),
    });
  }

  const available = new Set<DocumentKey>(
    availableDocuments(organisme.federation)
  );

  const allDocuments = [
    {
      key: "pv",
      type: "pv" as const,
      icon: FileText,
      title: "PV de formation",
      description: "Procès-verbal avec l'issue de chaque stagiaire.",
      disabled: empty,
      run: downloadPv,
    },
    {
      key: "emargement",
      type: "emargement" as const,
      icon: ClipboardCheck,
      title: "Feuille d'émargement",
      description:
        session.slots.length === 0
          ? "Ajoutez d'abord des créneaux au programme."
          : "Présences par créneau, à signer ou à archiver.",
      disabled: empty || session.slots.length === 0,
      run: () =>
        generateEmargementPDF(session, session.slots, inscriptions, {
          formateurs: assignedFormateurs,
          organismeLogoBase64,
          templateConfig: emargementTemplateConfig,
          templateAssets,
          templateVariables: sessionTemplateVariables,
        }),
    },
    {
      key: "all-fise",
      type: "fise" as const,
      icon: Files,
      title: "Toutes les FISE",
      description: "Fiches individuelles de suivi, en un seul PDF.",
      disabled: empty,
      run: () =>
        downloadAllFisePDF({
          session,
          inscriptions,
          formateur,
          equipePedagogique,
          responsablePedagogique,
          organismeLogoBase64,
          headerLines,
          practiceData,
          templateConfig: fiseTemplateConfig,
          grilleTemplateConfig,
          templateAssets,
          templateVariables: sessionTemplateVariables,
        }),
    },
    signing.signature
      ? {
          key: "all-attestations",
          type: "attestation" as const,
          icon: ScrollText,
          title: "Attestations de fin de formation",
          description: "Versions signées, en un seul PDF.",
          disabled: signedIds.size === 0,
          run: () => {
            window.location.href = signedUrl();
          },
        }
      : {
          key: "all-attestations",
          type: "attestation" as const,
          icon: ScrollText,
          title: "Attestations (aperçu non signé)",
          description:
            withResult.length > 0
              ? `${withResult.length} stagiaire${withResult.length > 1 ? "s" : ""} avec un résultat saisi.`
              : "Saisissez d'abord les résultats dans l'onglet Résultats.",
          disabled: withResult.length === 0,
          run: () =>
            generateAllAttestationsPDF(
              session,
              withResult,
              formateur,
              attestationTemplateOptions
            ),
        },
    ...(isPSC
      ? [
          {
            key: "all-fiches",
            type: "fiche-formative" as const,
            icon: ClipboardList,
            title: "Fiches d'évaluation formative",
            description: "Une fiche par stagiaire (PSC).",
            disabled: empty,
            run: () =>
              generateAllFichesEvaluationPDF(
                session,
                inscriptions,
                formateur,
                organismeLogoBase64,
                {
                  practiceData,
                  templateConfig: ficheFormativeTemplateConfig,
                  templateAssets,
                  templateVariables: sessionTemplateVariables,
                }
              ),
          },
        ]
      : []),
  ];
  const sessionDocuments = [
    ...allDocuments.filter((doc) => available.has(doc.type)),
    ...(quizData && quizData.groupStats.finishedCount > 0
      ? [
          {
            key: "quiz-bilan",
            icon: BarChart3,
            title: "Bilan pédagogique des quiz",
            description: `${quizData.groupStats.finishedCount} quiz terminé${quizData.groupStats.finishedCount > 1 ? "s" : ""} · Scores nominatifs, progression et synthèse par thème (Qualiopi).`,
            disabled: empty,
            run: () =>
              downloadQuizBilanPDF({
                session,
                inscriptions,
                quizData,
                headerLines,
                organismeLogoBase64,
                formateurName: [formateur.firstName, formateur.lastName]
                  .filter(Boolean)
                  .join(" "),
              }),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <AttestationsPublication
        sessionId={session.id}
        publishedAt={session.attestationsPublishedAt}
        inscriptions={inscriptions}
        signing={signing}
      />
      <Card>
        <CardHeader>
          <CardTitle>Documents de la session</CardTitle>
          <CardDescription>
            Générés à partir des données actuelles de la session.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y rounded-lg border">
            {sessionDocuments.map((doc) => (
              <li
                key={doc.key}
                className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <doc.icon
                    className="text-muted-foreground mt-0.5 h-5 w-5 shrink-0"
                    aria-hidden
                  />
                  <div>
                    <p className="font-medium">{doc.title}</p>
                    <p className="text-muted-foreground text-sm">
                      {doc.description}
                    </p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  className="self-end sm:self-auto"
                  disabled={doc.disabled || generating !== null}
                  onClick={() => generate(doc.key, doc.run)}
                  aria-label={`Télécharger : ${doc.title}`}
                >
                  {generating === doc.key ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <FileDown className="mr-2 h-4 w-4" />
                  )}
                  {generating === doc.key ? "Génération…" : "Télécharger"}
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documents par stagiaire</CardTitle>
        </CardHeader>
        <CardContent>
          {empty ? (
            <p className="text-muted-foreground bg-muted/20 rounded-lg border border-dashed py-6 text-center text-sm">
              Aucun stagiaire inscrit à cette session.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {inscriptions.map((inscription) => {
                const name =
                  `${inscription.trainee?.firstName ?? ""} ${inscription.trainee?.lastName ?? ""}`.trim();
                const isSigned = signedIds.has(inscription.id);
                return (
                  <li
                    key={inscription.id}
                    className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <span className="font-medium">{name}</span>
                    <div className="flex flex-wrap gap-2 self-end sm:self-auto">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          !inscription.attestationResult || generating !== null
                        }
                        onClick={() => {
                          if (isSigned) {
                            window.location.href = signedUrl(inscription.id);
                            return;
                          }
                          generate(`${inscription.id}-attestation`, () =>
                            generateAttestationPDF(
                              session,
                              inscription,
                              formateur,
                              attestationTemplateOptions
                            )
                          );
                        }}
                        aria-label={
                          isSigned
                            ? `Attestation signée de ${name}`
                            : `Aperçu non signé de l'attestation de ${name}`
                        }
                        title={
                          inscription.attestationResult
                            ? undefined
                            : "Résultat de l'attestation non saisi"
                        }
                      >
                        <ScrollText className="mr-1 h-4 w-4" />
                        Attestation
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={generating !== null}
                        onClick={() =>
                          generate(inscription.id, () =>
                            downloadFisePDF({
                              session,
                              inscription,
                              formateur,
                              equipePedagogique,
                              responsablePedagogique,
                              organismeLogoBase64,
                              headerLines,
                              practiceData,
                              templateConfig: fiseTemplateConfig,
                              grilleTemplateConfig,
                              templateAssets,
                              templateVariables: sessionTemplateVariables,
                            })
                          )
                        }
                        aria-label={`FISE de ${name}`}
                      >
                        {generating === inscription.id ? (
                          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                        ) : (
                          <Files className="mr-1 h-4 w-4" />
                        )}
                        FISE
                      </Button>
                      {isPSC && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={generating !== null}
                          onClick={() =>
                            generate(`${inscription.id}-fiche`, () =>
                              generateFicheEvaluationPDF(
                                session,
                                inscription,
                                formateur,
                                organismeLogoBase64,
                                {
                                  practiceData,
                                  templateConfig: ficheFormativeTemplateConfig,
                                  templateAssets,
                                  templateVariables: sessionTemplateVariables,
                                }
                              )
                            )
                          }
                          aria-label={`Fiche d'évaluation de ${name}`}
                        >
                          <ClipboardList className="mr-1 h-4 w-4" />
                          Fiche éval.
                        </Button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
