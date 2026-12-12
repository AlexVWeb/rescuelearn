"use client";

import { Card } from "@/components/ui/card";
import { useValidation } from "../hooks/use-validation";
import { PinStep } from "./pin-step";
import { NameStep } from "./name-step";
import { DobStep } from "./dob-step";
import { ConfirmStep } from "./confirm-step";
import { SuccessStep } from "./success-step";

export function ValidationContent() {
  const {
    step,
    pin,
    letters,
    dob,
    email,
    requiresDob,
    requiresEmail,
    disambiguationMode,
    filteredTrainees,
    sessionDetails,
    loading,
    error,
    letterRefs,
    setPin,
    setDob,
    setEmail,
    setDisambiguationMode,
    switchToFormateurEmail,
    handleVerifyPin,
    handleLetterChange,
    handleLetterKeyDown,
    filterTrainees,
    handleConfirmDob,
    resetLetters,
    handleValidatePresence,
    goBack,
    restart,
  } = useValidation();

  return (
    <Card className="w-full max-w-md shadow-lg">
      {step === "enter_pin" && (
        <PinStep
          pin={pin}
          loading={loading}
          error={error}
          onPinChange={setPin}
          onSubmit={handleVerifyPin}
        />
      )}

      {step === "enter_name" && (
        <NameStep
          letters={letters}
          loading={loading}
          error={error}
          sessionDetails={sessionDetails}
          letterRefs={letterRefs}
          onLetterChange={handleLetterChange}
          onLetterKeyDown={handleLetterKeyDown}
          onSearch={filterTrainees}
          onRetry={resetLetters}
          onBack={goBack}
        />
      )}

      {step === "enter_dob" && (
        <DobStep
          dob={dob}
          email={email}
          requiresDob={requiresDob}
          requiresEmail={requiresEmail}
          mode={disambiguationMode}
          loading={loading}
          error={error}
          sessionDetails={sessionDetails}
          onDobChange={setDob}
          onEmailChange={setEmail}
          onModeChange={setDisambiguationMode}
          onSubmit={handleConfirmDob}
          onBack={goBack}
        />
      )}

      {step === "confirm_trainee" && (
        <ConfirmStep
          filteredTrainees={filteredTrainees}
          sessionDetails={sessionDetails}
          loading={loading}
          error={error}
          showFormateurSwitch={
            requiresEmail &&
            !filteredTrainees.some((t) => t.kind === "formateur")
          }
          onSwitchToFormateur={switchToFormateurEmail}
          onValidate={handleValidatePresence}
          onNotMe={goBack}
        />
      )}

      {step === "success" && <SuccessStep onRestart={restart} />}
    </Card>
  );
}
