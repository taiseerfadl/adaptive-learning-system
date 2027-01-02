"use client";

import * as React from "react";
import type { UseFormSetValue } from "react-hook-form";
import { Button, Checkbox, Skeleton } from "@/components/ui";
import type { AuthoringCourse } from "@/hooks/use-authoring-options";
import type { QuestionFormValues } from "@/lib/question-bank/form-schema";
import { useLanguage } from "@/context/language-context";

interface ConceptPickerProps {
  courses: AuthoringCourse[];
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  conceptSelections: QuestionFormValues["conceptSelections"];
  setValue: UseFormSetValue<QuestionFormValues>;
  submitAttempted: boolean;
  selectionError?: string;
}

export function ConceptPicker({
  courses,
  loading,
  error,
  onRetry,
  conceptSelections,
  setValue,
  submitAttempted,
  selectionError,
}: ConceptPickerProps) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h2 className="text-base font-semibold text-[var(--color-text)]">
          {t("questionBank.conceptsTitle", undefined, "المفاهيم")}{" "}
          <span className="text-red-400">*</span>
        </h2>
        <p className="text-xs text-[var(--color-text-muted)]">
          {t(
            "questionBank.conceptsSubtitle",
            undefined,
            "اختر مفهومًا واحدًا على الأقل وحدد مفهومًا رئيسيًا واحدًا لكل دورة",
          )}
        </p>
      </div>

      {selectionError && (
        <p className="text-xs text-red-400">{selectionError}</p>
      )}

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-500/30 bg-red-500/5 p-3">
          <p className="text-sm text-red-400">
            {t("questionBank.coursesLoadError", undefined, "تعذّر تحميل الدورات")}
          </p>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {t("questionBank.retryBtn", undefined, "إعادة المحاولة")}
          </Button>
        </div>
      ) : courses.length === 0 ? (
        <p className="text-sm text-[var(--color-text-muted)]">
          {t(
            "questionBank.noCoursesOrConcepts",
            undefined,
            "لا توجد دورات أو مفاهيم متاحة لربطها بهذا السؤال",
          )}
        </p>
      ) : (
        courses.map((course) => {
          const selectedInCourse = course.concepts.filter(
            (cn) => conceptSelections[String(cn.conceptId)]?.selected,
          );
          const primaryCount = selectedInCourse.filter(
            (cn) => conceptSelections[String(cn.conceptId)]?.isPrimary,
          ).length;
          const hasPrimaryError =
            selectedInCourse.length > 0 &&
            primaryCount !== 1 &&
            submitAttempted;

          return (
            <div
              key={course.courseId}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
            >
              <p className="mb-2 text-sm font-medium text-[var(--color-text)]">
                {course.title}
              </p>
              {hasPrimaryError && (
                <p className="mb-2 text-xs text-red-400">
                  {t(
                    "questionBank.coursePrimaryConceptError",
                    undefined,
                    "يجب تحديد مفهوم رئيسي واحد بالضبط لهذه الدورة",
                  )}
                </p>
              )}
              <div className="flex flex-col gap-1.5">
                {course.concepts.map((cn) => {
                  const key = String(cn.conceptId);
                  const sel = conceptSelections[key];
                  const isSelected = sel?.selected ?? false;
                  const isPrimary = sel?.isPrimary ?? false;

                  return (
                    <div key={cn.conceptId} className="flex items-center gap-3">
                      <Checkbox
                        checked={isSelected}
                        onCheckedChange={(checked) => {
                          const newSel = !!checked;
                          setValue(`conceptSelections.${key}`, {
                            selected: newSel,
                            isPrimary: newSel ? isPrimary : false,
                          });
                        }}
                        aria-label={t(
                          "questionBank.selectConceptAria",
                          { name: cn.name },
                          `اختيار المفهوم ${cn.name}`,
                        )}
                      />
                      <span className="flex-1 text-sm text-[var(--color-text)]">
                        {cn.name}
                      </span>
                      {isSelected && (
                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--color-text-secondary)]">
                          <input
                            type="radio"
                            name={`primary_course_${course.courseId}`}
                            checked={isPrimary}
                            onChange={() => {
                              for (const sibling of course.concepts) {
                                const sibKey = String(sibling.conceptId);
                                const sibSel = conceptSelections[sibKey];
                                if (sibSel?.selected) {
                                  setValue(`conceptSelections.${sibKey}`, {
                                    selected: true,
                                    isPrimary:
                                      sibling.conceptId === cn.conceptId,
                                  });
                                }
                              }
                            }}
                            className="accent-blue-600"
                          />
                          {t("questionBank.primaryConceptLabel", undefined, "رئيسي")}
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
