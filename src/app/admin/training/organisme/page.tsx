import { notFound } from "next/navigation";
import { getLogoAsBase64 } from "@/lib/organisme-logo";
import { getMyOrganismeAction } from "@/app/actions/organisme.actions";
import { getOrganismeMembersAction } from "@/app/actions/members.actions";
import { getPendingInvitationsAction } from "@/app/actions/invitation.actions";
import { getOrganismeModules } from "@/lib/organisme-modules/service";
import {
  buildOrganismeTemplateVariables,
  getOrganismeTemplatesData,
} from "@/lib/document-builder/service";
import { OrganismeDetailClient } from "@/app/admin/organismes/[id]/organisme-detail-client";
import { getWelcomeSettings } from "@/app/admin/training/actions";
import { WelcomeSettings } from "./components/welcome-settings";

export default async function MonOrganismePage() {
  const organismeResult = await getMyOrganismeAction();

  if (!organismeResult.success || !organismeResult.data) {
    notFound();
  }

  const organisme = organismeResult.data;
  const [
    logoBase64,
    modules,
    welcome,
    membersResult,
    invitationsResult,
    templatesData,
  ] = await Promise.all([
    getLogoAsBase64(organisme.logo),
    getOrganismeModules(organisme.id),
    getWelcomeSettings(),
    getOrganismeMembersAction(),
    getPendingInvitationsAction(organisme.id),
    getOrganismeTemplatesData(organisme.id),
  ]);
  const members =
    membersResult.success && membersResult.data ? membersResult.data : [];

  const invitations =
    invitationsResult.success && invitationsResult.data
      ? invitationsResult.data.map((inv) => ({
          ...inv,
          role: inv.role || "FORMATEUR",
        }))
      : [];

  const documentTemplates = {
    shared: templatesData.shared,
    templates: templatesData.templates,
    assets: templatesData.assets,
    assetsBase64: templatesData.assetsBase64,
    organismeVariables: buildOrganismeTemplateVariables(organisme),
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Mon organisme</h1>
        <p className="text-muted-foreground text-sm">{organisme.name}</p>
      </div>

      <OrganismeDetailClient
        organisme={organisme}
        members={members}
        invitations={invitations}
        logoBase64={logoBase64}
        modules={modules}
        documentTemplates={documentTemplates}
        canManageAvailability={false}
        welcomeTab={<WelcomeSettings {...welcome} />}
      />
    </div>
  );
}
