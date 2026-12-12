import { describe, expect, it } from "vitest";
import { TEMPLATE_IDS } from "@/lib/documents/catalog";
import {
  createDefaultSharedBranding,
  createInheritingChromeOverride,
  type ChromeOverrideLayout,
} from "@/lib/document-builder";
import type { OrganismeTemplatesClientData } from "@/lib/document-builder/runtime";
import { buildTemplatePreview } from "./template-preview";

const PNG_1X1 =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("buildTemplatePreview", () => {
  it("génère un Blob PDF valide pour chacun des 9 modèles avec charte partagée + surcharges overlay (incluant emargement et pv)", async () => {
    const shared = createDefaultSharedBranding();
    const emargementOverride: ChromeOverrideLayout = {
      ...createInheritingChromeOverride(),
      overlay: {
        blocks: [
          {
            id: "overlay-emargement-sig-formateur",
            type: "signature",
            role: "formateur",
            x: 212,
            y: 147,
            width: 80,
            height: 34,
            zIndex: 10,
            visible: true,
            label: "Formateur(s) : {{formateur.allNames}}",
            showMetadata: true,
            fontSize: 9,
            pageTarget: "last",
          },
          {
            id: "text_date",
            type: "text",
            x: 213,
            y: 183,
            width: 78,
            height: 10,
            zIndex: 11,
            visible: true,
            content: "{{document.signatureDate}}",
            fontSize: 9.5,
            fontWeight: "normal",
            italic: false,
            underline: false,
            align: "left",
            lineHeight: 1.3,
            borderWidth: 0,
            padding: 0,
            pageTarget: "last",
          },
        ],
      },
    };
    const pvOverride: ChromeOverrideLayout = {
      ...createInheritingChromeOverride(),
      overlay: {
        blocks: [
          {
            id: "overlay-pv-sig-formateur",
            type: "signature",
            role: "formateur",
            x: 92,
            y: 162,
            width: 105,
            height: 29,
            zIndex: 10,
            visible: true,
            label: "{{formateur.allNames}}",
            showMetadata: true,
            fontSize: 9,
            pageTarget: "last",
          },
          {
            id: "text_today",
            type: "text",
            x: 37,
            y: 170.5,
            width: 29,
            height: 6,
            zIndex: 11,
            visible: true,
            content: "{{document.today}}",
            fontSize: 10,
            fontWeight: "normal",
            italic: false,
            underline: false,
            align: "left",
            lineHeight: 1.3,
            borderWidth: 0,
            padding: 0,
            pageTarget: "all",
          },
        ],
      },
    };

    const templatesData: OrganismeTemplatesClientData = {
      shared,
      templates: {
        emargement: emargementOverride,
        pv: pvOverride,
      },
      assets: [],
      assetsBase64: {},
      organismeVariables: {
        "organisme.name": "Croix Blanche Lyon",
        "organisme.city": "Lyon",
        "organisme.headerText": "Croix Blanche Lyon\nLyon",
      },
    };

    for (const id of TEMPLATE_IDS) {
      const blob = await buildTemplatePreview(id, {
        organisme: {
          name: "Croix Blanche Lyon",
          city: "Lyon",
          documentHeader: null,
          federation: "CROIX_BLANCHE",
          federationName: null,
        },
        logoBase64: PNG_1X1,
        templatesData,
      });
      expect(blob.size, `Blob vide pour ${id}`).toBeGreaterThan(500);
    }
  });
});
