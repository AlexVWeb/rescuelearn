"use client";

import React from "react";
import {
  Activity,
  Ambulance,
  Award,
  BookOpen,
  Compass,
  Droplets,
  Flag,
  Flame,
  HeartPulse,
  HelpCircle,
  PhoneCall,
  ShieldAlert,
  Siren,
  Stethoscope,
  Trophy,
  Wind,
} from "lucide-react";
import type { ProgressionIconKey } from "@/lib/progression/path-config";

export function ProgressionIcon({
  icon,
  fallback = "shield",
  className,
}: {
  icon: ProgressionIconKey | null | undefined;
  fallback?: ProgressionIconKey;
  className?: string;
}) {
  const key = icon ?? fallback;

  switch (key) {
    case "phone":
      return <PhoneCall className={className} aria-hidden="true" />;
    case "siren":
      return <Siren className={className} aria-hidden="true" />;
    case "heart":
      return <HeartPulse className={className} aria-hidden="true" />;
    case "droplets":
      return <Droplets className={className} aria-hidden="true" />;
    case "wind":
      return <Wind className={className} aria-hidden="true" />;
    case "ambulance":
      return <Ambulance className={className} aria-hidden="true" />;
    case "activity":
      return <Activity className={className} aria-hidden="true" />;
    case "stethoscope":
      return <Stethoscope className={className} aria-hidden="true" />;
    case "flame":
      return <Flame className={className} aria-hidden="true" />;
    case "compass":
      return <Compass className={className} aria-hidden="true" />;
    case "book":
      return <BookOpen className={className} aria-hidden="true" />;
    case "trophy":
      return <Trophy className={className} aria-hidden="true" />;
    case "flag":
      return <Flag className={className} aria-hidden="true" />;
    case "award":
      return <Award className={className} aria-hidden="true" />;
    case "help":
      return <HelpCircle className={className} aria-hidden="true" />;
    case "shield":
    default:
      return <ShieldAlert className={className} aria-hidden="true" />;
  }
}
