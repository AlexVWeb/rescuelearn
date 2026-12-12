"use client";

import { motion } from "framer-motion";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { MarkdownContent } from "@/components/markdown-content";
import {
  openReferencielPdf,
  pageFromReference,
} from "@/lib/open-referenciel-pdf";

interface LearningCardProps {
  theme: string;
  niveau: string;
  info: string;
  reference: string;
  pdfUrl?: string;
  className?: string;
}

export function LearningCard({
  theme,
  niveau,
  info,
  reference,
  pdfUrl,
  className,
}: LearningCardProps) {
  const handleReferenceClick = (e: React.MouseEvent, reference: string) => {
    if (!pdfUrl) return;
    e.stopPropagation();
    openReferencielPdf(pdfUrl, pageFromReference(reference));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-white p-6 shadow-sm transition-all hover:shadow-md",
        className
      )}
    >
      <div className="relative z-10">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <h3 className="text-lg font-semibold text-gray-900">{theme}</h3>
            <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">
              {niveau}
            </span>
          </div>
        </div>

        <div className="mt-4">
          <MarkdownContent
            content={info}
            className="prose-card text-sm leading-relaxed text-gray-600 [&_strong]:text-gray-900"
          />
        </div>

        {reference && (
          <div
            className={cn(
              "mt-4 flex items-center text-sm transition-colors",
              pdfUrl
                ? "cursor-pointer text-blue-600 hover:text-blue-800"
                : "text-gray-500"
            )}
            onClick={(e) => handleReferenceClick(e, reference)}
          >
            <BookOpen
              className={cn(
                "mr-2 h-4 w-4",
                pdfUrl ? "text-blue-600" : "text-gray-500"
              )}
            />
            <span className="underline decoration-dotted">{reference}</span>
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-blue-50/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
    </motion.div>
  );
}
