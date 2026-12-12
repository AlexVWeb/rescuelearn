import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ArrowLeft } from "lucide-react";
import { DisambiguationMode, SessionDetails } from "../types";

interface DobStepProps {
  dob: string;
  email: string;
  requiresDob: boolean;
  requiresEmail: boolean;
  mode: DisambiguationMode;
  loading: boolean;
  error: string;
  sessionDetails: SessionDetails;
  onDobChange: (value: string) => void;
  onEmailChange: (value: string) => void;
  onModeChange: (mode: DisambiguationMode) => void;
  onSubmit: (e: React.FormEvent) => void;
  onBack: () => void;
}

export function DobStep({
  dob,
  email,
  requiresDob,
  requiresEmail,
  mode,
  loading,
  error,
  sessionDetails,
  onDobChange,
  onEmailChange,
  onModeChange,
  onSubmit,
  onBack,
}: DobStepProps) {
  const showModeSwitch = requiresDob && requiresEmail;
  const isEmailMode = mode === "email";
  const canSubmit = isEmailMode ? Boolean(email.trim()) : Boolean(dob);

  return (
    <>
      <CardHeader className="space-y-2 text-center">
        <CardTitle className="text-xl font-bold">
          {sessionDetails.title}
        </CardTitle>
        <CardDescription className="text-primary font-medium">
          {sessionDetails.slot}
        </CardDescription>
        <p className="text-muted-foreground pt-2 text-sm">
          {isEmailMode
            ? "Veuillez renseigner votre adresse e-mail formateur pour confirmer votre identité"
            : "Veuillez renseigner votre date de naissance pour confirmer votre identité"}
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-4">
          {showModeSwitch && (
            <div className="bg-muted grid grid-cols-2 gap-1 rounded-lg p-1">
              <Button
                type="button"
                variant={!isEmailMode ? "default" : "ghost"}
                size="sm"
                onClick={() => onModeChange("dob")}
                disabled={loading}
              >
                Stagiaire
              </Button>
              <Button
                type="button"
                variant={isEmailMode ? "default" : "ghost"}
                size="sm"
                onClick={() => onModeChange("email")}
                disabled={loading}
              >
                Formateur
              </Button>
            </div>
          )}

          {isEmailMode ? (
            <Input
              className="h-12 text-center text-base"
              type="email"
              placeholder="votre.email@exemple.fr"
              value={email}
              onChange={(e) => onEmailChange(e.target.value)}
              disabled={loading}
              required
              autoFocus
            />
          ) : (
            <Input
              className="h-12 text-center text-lg"
              type="date"
              value={dob}
              onChange={(e) => onDobChange(e.target.value)}
              disabled={loading}
              required
              autoFocus
            />
          )}

          {error && (
            <p className="text-destructive text-center text-sm font-medium">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="ghost"
              className="flex-1"
              onClick={onBack}
              disabled={loading}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>
            <Button
              type="submit"
              className="flex-1"
              disabled={!canSubmit || loading}
            >
              Confirmer
            </Button>
          </div>
        </form>
      </CardContent>
    </>
  );
}
