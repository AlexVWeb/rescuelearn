"use client";

import { Paintbrush, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  createDefaultSharedBranding,
  type SharedBrandingLayout,
} from "@/lib/document-builder";

interface SharedBrandingCardProps {
  shared: SharedBrandingLayout | null;
  onCustomize: () => void;
}

export function SharedBrandingCard({
  shared,
  onCustomize,
}: SharedBrandingCardProps) {
  const effective = shared ?? createDefaultSharedBranding();
  const isCustomized = shared !== null;
  const headerCount = effective.header.blocks.filter((b) => b.visible).length;
  const footerCount = effective.footer.blocks.filter((b) => b.visible).length;

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Sparkles className="text-primary h-4 w-4" aria-hidden />
              Charte partagée des documents
            </CardTitle>
            <Badge variant={isCustomized ? "default" : "secondary"}>
              {isCustomized ? "Personnalisée" : "Par défaut"}
            </Badge>
          </div>
          <CardDescription>
            Définissez une seule fois votre en-tête (logos, coordonnées), votre
            pied de page et vos couleurs. Tous les modèles compatibles en
            héritent automatiquement, avec possibilité de surcharge par
            document.
          </CardDescription>
        </div>

        <Button
          type="button"
          onClick={onCustomize}
          className="shrink-0 self-start"
        >
          <Paintbrush className="mr-2 h-4 w-4" />
          Personnaliser la charte
        </Button>
      </CardHeader>

      <CardContent>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-muted-foreground">Couleurs :</span>
            <ColorDot
              color={effective.theme.primaryColor}
              label={`Primaire (${effective.theme.primaryColor})`}
            />
            <ColorDot
              color={effective.theme.secondaryColor}
              label={`Secondaire (${effective.theme.secondaryColor})`}
            />
            <ColorDot
              color={effective.theme.textColor}
              label={`Texte (${effective.theme.textColor})`}
            />
          </div>

          <div className="text-muted-foreground">
            Police :{" "}
            <span className="text-foreground font-medium">
              {effective.theme.fontFamily}
            </span>
          </div>

          <div className="text-muted-foreground">
            En-tête :{" "}
            <span className="text-foreground font-medium">
              {effective.header.heightMm} mm ({headerCount}{" "}
              {headerCount > 1 ? "blocs" : "bloc"})
            </span>
          </div>

          <div className="text-muted-foreground">
            Pied de page :{" "}
            <span className="text-foreground font-medium">
              {effective.footer.heightMm} mm ({footerCount}{" "}
              {footerCount > 1 ? "blocs" : "bloc"})
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ColorDot({ color, label }: { color: string; label: string }) {
  return (
    <span
      className="inline-block h-4 w-4 rounded-full border shadow-xs"
      style={{ backgroundColor: color }}
      title={label}
      aria-label={label}
    />
  );
}
