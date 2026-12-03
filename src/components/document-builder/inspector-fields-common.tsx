"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Plus } from "lucide-react";
import {
  HEX_COLOR_REGEX,
  getVariablesForScopes,
  type VariableScope,
} from "@/lib/document-builder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

function clampNumber(value: number, min?: number, max?: number): number {
  let next = value;
  if (min !== undefined && next < min) next = min;
  if (max !== undefined && next > max) next = max;
  return next;
}

export function NumberInput({
  id,
  label,
  value,
  min,
  max,
  step = 0.5,
  disabled,
  labelClassName = "text-[11px]",
  inputClassName = "h-7 px-2 text-xs",
  onCommit,
}: {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
  labelClassName?: string;
  inputClassName?: string;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState<string>(() => String(value));
  const lastCommittedRef = useRef<number | null>(null);

  useEffect(() => {
    if (lastCommittedRef.current === value) {
      lastCommittedRef.current = null;
      return;
    }
    lastCommittedRef.current = null;
    setDraft(String(value));
  }, [value, id]);

  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id} className={labelClassName}>
        {label}
      </Label>
      <Input
        id={id}
        type="number"
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        value={draft}
        onChange={(event) => {
          const raw = event.target.value;
          setDraft(raw);
          const trimmed = raw.trim();
          if (
            trimmed === "" ||
            trimmed === "-" ||
            trimmed === "." ||
            trimmed === "-."
          ) {
            return;
          }
          const parsed = Number(trimmed);
          if (Number.isFinite(parsed)) {
            const clamped = clampNumber(parsed, min, max);
            if (clamped !== value) {
              lastCommittedRef.current = clamped;
              onCommit(clamped);
            }
          }
        }}
        onBlur={() => {
          lastCommittedRef.current = null;
          setDraft(String(clampNumber(value, min, max)));
        }}
        className={inputClassName}
      />
    </div>
  );
}

export function OptionalColorField({
  id,
  label,
  value,
  fallback,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value?: string;
  fallback: string;
  disabled?: boolean;
  onChange: (next?: string) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <div className="flex items-center gap-1.5">
        <input
          id={id}
          type="color"
          disabled={disabled}
          value={value && HEX_COLOR_REGEX.test(value) ? value : fallback}
          onChange={(event) => onChange(event.target.value)}
          className="h-7 w-8 cursor-pointer rounded border bg-transparent p-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        />
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={disabled}
            className="h-7 px-1.5 text-[11px]"
            onClick={() => onChange(undefined)}
          >
            Auto
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export function VariableInsertPopover({
  allowedScopes,
  disabled,
  onInsert,
}: {
  allowedScopes: readonly VariableScope[];
  disabled?: boolean;
  onInsert: (token: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const variables = useMemo(
    () => getVariablesForScopes(allowedScopes),
    [allowedScopes]
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="h-6 px-2 text-[11px]"
        >
          <Plus className="size-3" />
          Variable
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2">
        <div className="max-h-60 space-y-1 overflow-y-auto">
          {variables.map((v) => (
            <button
              key={v.key}
              type="button"
              onClick={() => {
                onInsert(`{{${v.key}}}`);
                setOpen(false);
              }}
              className="hover:bg-accent flex w-full flex-col rounded px-2 py-1 text-left text-xs"
            >
              <span className="font-medium">{v.label}</span>
              <span className="text-muted-foreground font-mono text-[10px]">
                {`{{${v.key}}}`}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
