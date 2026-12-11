"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { VehiclePose, VehicleStyle } from "./types";

interface RescuyRoadVehicleProps {
  pose: VehiclePose;
  vehicleStyle?: VehicleStyle;
  celebrating?: boolean;
}

function RescuerCharacterSvg() {
  return (
    <svg
      width="54"
      height="62"
      viewBox="0 0 54 62"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Ombre portée au sol */}
      <ellipse
        cx="27"
        cy="57"
        rx="16"
        ry="3.5"
        className="fill-slate-900/15 dark:fill-slate-950/65"
      />
      {/* Bottines / chaussures */}
      <rect
        x="17.5"
        y="50"
        width="7.5"
        height="5.5"
        rx="2.6"
        className="fill-slate-800 dark:fill-slate-900"
      />
      <rect
        x="29"
        y="50"
        width="7.5"
        height="5.5"
        rx="2.6"
        className="fill-slate-800 dark:fill-slate-900"
      />
      {/* Pantalon secouriste marine */}
      <rect
        x="19"
        y="40"
        width="6"
        height="11.5"
        rx="2.5"
        className="fill-slate-700 dark:fill-slate-600"
      />
      <rect
        x="29"
        y="40"
        width="6"
        height="11.5"
        rx="2.5"
        className="fill-slate-700 dark:fill-slate-600"
      />
      {/* Bras gauche qui salue */}
      <path
        d="M17 31 L10.5 23.5"
        strokeWidth="5.2"
        strokeLinecap="round"
        className="stroke-blue-600 dark:stroke-blue-500"
      />
      <circle cx="9.8" cy="22.5" r="3" fill="#FCD5B5" />
      {/* Bras droit tenant une trousse de secours */}
      <path
        d="M37 31 L42 38"
        strokeWidth="5.2"
        strokeLinecap="round"
        className="stroke-blue-600 dark:stroke-blue-500"
      />
      <circle cx="42.5" cy="39" r="2.8" fill="#FCD5B5" />
      {/* Mini trousse de secours rouge */}
      <rect
        x="38"
        y="40"
        width="11"
        height="9"
        rx="2.2"
        className="fill-rose-500 stroke-rose-700/40"
        strokeWidth="1"
      />
      <rect x="42.6" y="42" width="1.8" height="5" rx="0.6" fill="#FFFFFF" />
      <rect x="41" y="43.6" width="5" height="1.8" rx="0.6" fill="#FFFFFF" />
      {/* Buste / veste secouriste bleue */}
      <rect
        x="16.5"
        y="25.5"
        width="21"
        height="16.5"
        rx="6"
        className="fill-blue-600 dark:fill-blue-500"
      />
      {/* Bande réfléchissante jaune fluo */}
      <rect
        x="16.5"
        y="35"
        width="21"
        height="3.2"
        className="fill-amber-300 dark:fill-amber-400"
      />
      {/* Badge croix de secourisme sur la poitrine */}
      <circle cx="27" cy="30.5" r="3.4" fill="#FFFFFF" />
      <rect
        x="26.2"
        y="28.3"
        width="1.6"
        height="4.4"
        rx="0.5"
        className="fill-rose-500"
      />
      <rect
        x="24.8"
        y="29.7"
        width="4.4"
        height="1.6"
        rx="0.5"
        className="fill-rose-500"
      />
      {/* Tête souriante */}
      <circle cx="27" cy="15.5" r="9.5" fill="#FCD5B5" />
      {/* Casquette / visière secouriste */}
      <path
        d="M17.5 13.5 C18 7.5 22 5.5 27 5.5 C32 5.5 36 7.5 36.5 13.5 Z"
        className="fill-blue-700 dark:fill-blue-600"
      />
      <path
        d="M16.5 13.2 H38.5 C38.5 14.8 36.5 15.4 33 15.4 H18 C17 15.4 16.5 14.5 16.5 13.2 Z"
        className="fill-blue-800 dark:fill-blue-700"
      />
      {/* Pastille blanche sur casquette */}
      <circle cx="27" cy="9.8" r="2.1" fill="#FFFFFF" />
      <rect
        x="26.5"
        y="8.6"
        width="1"
        height="2.4"
        rx="0.4"
        className="fill-rose-500"
      />
      <rect
        x="25.8"
        y="9.3"
        width="2.4"
        height="1"
        rx="0.4"
        className="fill-rose-500"
      />
      {/* Yeux & sourire */}
      <circle cx="23.6" cy="17.2" r="1.2" className="fill-slate-800" />
      <circle cx="30.4" cy="17.2" r="1.2" className="fill-slate-800" />
      <path
        d="M24 20.4 C25.3 22 28.7 22 30 20.4"
        strokeWidth="1.5"
        strokeLinecap="round"
        className="stroke-slate-800"
      />
      {/* Joues chaleureuses */}
      <circle cx="21.4" cy="19.2" r="1.3" fill="#FDA4AF" fillOpacity="0.65" />
      <circle cx="32.6" cy="19.2" r="1.3" fill="#FDA4AF" fillOpacity="0.65" />
    </svg>
  );
}

function AmbulanceVehicleSvg() {
  return (
    <svg
      width="60"
      height="42"
      viewBox="0 0 60 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Faisceau de phares en mode sombre */}
      <path
        d="M52 24 L60 19 V33 L52 29 Z"
        className="fill-amber-200/0 dark:fill-amber-300/35"
      />
      {/* Ombre portée */}
      <ellipse
        cx="29"
        cy="37"
        rx="22"
        ry="3.5"
        className="fill-slate-900/15 dark:fill-slate-950/60"
      />
      {/* Gyrophare */}
      <rect
        x="25"
        y="6"
        width="9"
        height="4.5"
        rx="2.2"
        className="fill-sky-500 dark:fill-sky-400"
      />
      {/* Carrosserie ambulance */}
      <path
        d="M8 14 C8 11.2 10.2 9 13 9 H37 C39.3 9 41.3 10.3 42.3 12.3 L46.2 19 H50 C52.2 19 54 20.8 54 23 V30 C54 31.7 52.7 33 51 33 H11 C9.3 33 8 31.7 8 30 V14 Z"
        className="fill-white stroke-slate-300 dark:fill-slate-100 dark:stroke-slate-400"
        strokeWidth="1.5"
      />
      {/* Bande rouge/orange d'urgence */}
      <rect x="8.7" y="23" width="44.6" height="4" className="fill-rose-500" />
      {/* Pare-brise */}
      <path
        d="M37 12.2 H40.5 L44.3 19 H37 V12.2 Z"
        className="fill-sky-200 dark:fill-sky-300"
      />
      {/* Croix secourisme */}
      <rect
        x="19.5"
        y="13"
        width="3.6"
        height="9"
        rx="1"
        className="fill-rose-500"
      />
      <rect
        x="16.8"
        y="15.7"
        width="9"
        height="3.6"
        rx="1"
        className="fill-rose-500"
      />
      {/* Phare avant */}
      <rect
        x="51.5"
        y="25"
        width="2.5"
        height="4"
        rx="1"
        className="fill-amber-400"
      />
      {/* Roues */}
      <circle
        cx="18"
        cy="33"
        r="5"
        className="fill-slate-800 dark:fill-slate-900"
      />
      <circle cx="18" cy="33" r="2.2" className="fill-slate-300" />
      <circle
        cx="43"
        cy="33"
        r="5"
        className="fill-slate-800 dark:fill-slate-900"
      />
      <circle cx="43" cy="33" r="2.2" className="fill-slate-300" />
    </svg>
  );
}

export function RescuyRoadVehicle({
  pose,
  vehicleStyle = "rescuer",
  celebrating = false,
}: RescuyRoadVehicleProps) {
  const reducedMotion = Boolean(useReducedMotion());
  const isAmbulance = vehicleStyle === "ambulance";

  return (
    <motion.div
      aria-hidden="true"
      data-rescuy-style={vehicleStyle}
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              scale: 0.75,
            }
      }
      animate={{
        opacity: 1,
        scale: celebrating ? [1, 1.16, 1] : 1,
        left: `${pose.xPercent}%`,
        top: `${pose.y}px`,
      }}
      transition={{
        type: "spring",
        stiffness: 160,
        damping: 20,
        scale: { type: "tween", duration: 0.55, ease: "easeInOut" },
      }}
      className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 select-none"
    >
      <motion.div
        animate={
          reducedMotion
            ? undefined
            : isAmbulance
              ? {
                  y: [0, -3, 0],
                  rotate: [
                    pose.angleDeg - 1,
                    pose.angleDeg + 1,
                    pose.angleDeg - 1,
                  ],
                }
              : {
                  y: [0, -4, 0],
                  rotate: [-2, 2, -2],
                }
        }
        transition={{
          duration: isAmbulance ? 2.6 : 2.2,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="relative flex flex-col items-center"
      >
        {/* Halo doux : gyrophare sur ambulance, aura lumineuse discrète sur bonhomme */}
        {!reducedMotion && isAmbulance && (
          <motion.span
            animate={{ opacity: [0.25, 0.75, 0.25], scale: [0.9, 1.25, 0.9] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className="absolute -top-2 h-6 w-6 rounded-full bg-sky-400/50 blur-md dark:bg-sky-400/70"
          />
        )}

        <div
          style={{
            transform: pose.facingLeft ? "scaleX(-1)" : undefined,
          }}
          className="drop-shadow-md"
        >
          {isAmbulance ? <AmbulanceVehicleSvg /> : <RescuerCharacterSvg />}
        </div>

        <span className="-mt-1 rounded-full border border-blue-200/80 bg-white/95 px-2 py-0.5 text-[10px] font-extrabold text-blue-700 shadow-xs dark:border-blue-800/70 dark:bg-slate-900/95 dark:text-blue-300">
          Rescuy
        </span>
      </motion.div>
    </motion.div>
  );
}
