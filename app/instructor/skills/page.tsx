"use client";

import * as React from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Layers,
  Link2,
  Pencil,
  Plus,
  Sparkles,
  Tag,
  Trash2,
} from "lucide-react";
import { PageHeader } from "@/components/layout";
import { InstructorBackButton } from "@/components/instructor/instructor-back-button";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
} from "@/components/ui";
import { useLanguage } from "@/context/language-context";
import { instructorFetch } from "@/lib/api/instructor-fetch";

type SkillLevel = "beginner" | "intermediate" | "advanced";

interface SkillItem {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  level: SkillLevel;
}

interface TopicItem {
  id: string;
  name: string;
  description: string | null;
  skillId: string | null;
  skillName: string | null;
}

interface WorkspaceModule {
  id: string;
  courseId: string;
  title: string;
  order: number;
  skillIds: string[];
  topicIds: string[];
}

interface WorkspaceLesson {
  id: string;
  courseId: string;
  moduleId: string;
  courseTitle: string;
  moduleTitle: string;
  title: string;
  topic: string | null;
  skillIds: string[];
  topicIds: string[];
}

interface WorkspaceCourse {
  id: string;
  title: string;
  skillIds: string[];
  topicIds: string[];
  modules: WorkspaceModule[];
  lessons: WorkspaceLesson[];
}

const LEVEL_META: Record<
  SkillLevel,
  { ar: string; en: string; variant: "secondary" | "default" | "success" }
> = {
  beginner: { ar: "مبتدئ", en: "Beginner", variant: "secondary" },
  intermediate: { ar: "متوسط", en: "Intermediate", variant: "default" },
  advanced: { ar: "متقدم", en: "Advanced", variant: "success" },
};

function localizeApiError(
  raw: unknown,
  isEn: boolean,
  fallbackEn: string,
  fallbackAr: string,
): string {
  const msg = typeof raw === "string" ? raw.trim() : "";
  if (msg && (!isEn || !/[\u0600-\u06FF]/.test(msg))) {
    return msg;
  }
  return isEn ? fallbackEn : fallbackAr;
}

export default function InstructorSkillsTopicsPage() {
  const { locale, isRTL } = useLanguage();
  const isEn = locale === "en";

  const [skills, setSkills] = React.useState<SkillItem[]>([]);
  const [topics, setTopics] = React.useState<TopicItem[]>([]);
  const [courses, setCourses] = React.useState<WorkspaceCourse[]>([]);
  const [selectedCourseId, setSelectedCourseId] = React.useState("");
  const [selectedModuleId, setSelectedModuleId] = React.useState("");
  const [selectedLessonId, setSelectedLessonId] = React.useState("");

  const [loading, setLoading] = React.useState(true);
  const [savingSkill, setSavingSkill] = React.useState(false);
  const [savingTopic, setSavingTopic] = React.useState(false);
  const [savingCourseLinks, setSavingCourseLinks] = React.useState(false);
  const [savingModuleLinks, setSavingModuleLinks] = React.useState(false);
  const [savingLessonLinks, setSavingLessonLinks] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const [showAddForm, setShowAddForm] = React.useState(false);
  const [editingSkillId, setEditingSkillId] = React.useState<string | null>(
    null,
  );
  const [skillName, setSkillName] = React.useState("");
  const [skillCategory, setSkillCategory] = React.useState("");
  const [skillDescription, setSkillDescription] = React.useState("");
  const [skillLevel, setSkillLevel] =
    React.useState<SkillLevel>("intermediate");

  const [showTopicForm, setShowTopicForm] = React.useState(false);
  const [editingTopicId, setEditingTopicId] = React.useState<string | null>(
    null,
  );
  const [topicName, setTopicName] = React.useState("");
  const [topicDescription, setTopicDescription] = React.useState("");
  const [topicSkillId, setTopicSkillId] = React.useState<string>("none");

  const [draftCourseSkillIds, setDraftCourseSkillIds] = React.useState<
    string[]
  >([]);
  const [draftCourseTopicIds, setDraftCourseTopicIds] = React.useState<
    string[]
  >([]);
  const [draftModuleSkillIds, setDraftModuleSkillIds] = React.useState<
    string[]
  >([]);
  const [draftModuleTopicIds, setDraftModuleTopicIds] = React.useState<
    string[]
  >([]);
  const [lessonTopicInput, setLessonTopicInput] = React.useState("");
  const [draftLessonSkillIds, setDraftLessonSkillIds] = React.useState<
    string[]
  >([]);
  const [draftLessonTopicIds, setDraftLessonTopicIds] = React.useState<
    string[]
  >([]);

  const loadWorkspace = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await instructorFetch("/api/instructor/skills");
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Unable to load skills workspace.",
            "تعذر تحميل المهارات والموضوعات.",
          ),
        );
      }

      const nextSkills: SkillItem[] = data.data?.skills ?? [];
      const nextTopics: TopicItem[] = data.data?.topics ?? [];
      const nextCourses: WorkspaceCourse[] = data.data?.courses ?? [];
      setSkills(nextSkills);
      setTopics(nextTopics);
      setCourses(nextCourses);

      setSelectedCourseId((prev) =>
        prev && nextCourses.some((c) => c.id === prev)
          ? prev
          : (nextCourses[0]?.id ?? ""),
      );
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Unable to load skills workspace.",
          "تعذر تحميل المهارات والموضوعات.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  React.useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const selectedCourse = React.useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  );

  const modules = React.useMemo(
    () => selectedCourse?.modules ?? [],
    [selectedCourse],
  );

  const lessons = React.useMemo(
    () => selectedCourse?.lessons ?? [],
    [selectedCourse],
  );

  React.useEffect(() => {
    if (!selectedCourse) {
      setDraftCourseSkillIds([]);
      setDraftCourseTopicIds([]);
      setSelectedModuleId("");
      setSelectedLessonId("");
      return;
    }
    setDraftCourseSkillIds(selectedCourse.skillIds);
    setDraftCourseTopicIds(selectedCourse.topicIds ?? []);
    setSelectedModuleId((prev) =>
      prev && selectedCourse.modules.some((m) => m.id === prev)
        ? prev
        : (selectedCourse.modules[0]?.id ?? ""),
    );
    setSelectedLessonId((prev) =>
      prev && selectedCourse.lessons.some((l) => l.id === prev)
        ? prev
        : (selectedCourse.lessons[0]?.id ?? ""),
    );
  }, [selectedCourse]);

  const selectedModule = React.useMemo(
    () => modules.find((m) => m.id === selectedModuleId) ?? null,
    [modules, selectedModuleId],
  );

  React.useEffect(() => {
    if (!selectedModule) {
      setDraftModuleSkillIds([]);
      setDraftModuleTopicIds([]);
      return;
    }
    setDraftModuleSkillIds(selectedModule.skillIds);
    setDraftModuleTopicIds(selectedModule.topicIds);
  }, [selectedModule]);

  const selectedLesson = React.useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) ?? null,
    [lessons, selectedLessonId],
  );

  React.useEffect(() => {
    if (!selectedLesson) {
      setLessonTopicInput("");
      setDraftLessonSkillIds([]);
      setDraftLessonTopicIds([]);
      return;
    }
    setLessonTopicInput(selectedLesson.topic ?? "");
    setDraftLessonSkillIds(selectedLesson.skillIds);
    setDraftLessonTopicIds(selectedLesson.topicIds ?? []);
  }, [selectedLesson]);

  async function handleSaveSkill(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = skillName.trim();
    if (!trimmed || savingSkill) return;

    setSavingSkill(true);
    setError(null);
    setFeedback(null);

    try {
      const endpoint = editingSkillId
        ? `/api/instructor/skills/${editingSkillId}`
        : "/api/instructor/skills";
      const method = editingSkillId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: trimmed,
          category: skillCategory.trim() || null,
          description: skillDescription.trim() || null,
          level: skillLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to save skill.",
            "تعذر حفظ المهارة.",
          ),
        );
      }

      setSkillName("");
      setSkillCategory("");
      setSkillDescription("");
      setSkillLevel("intermediate");
      setEditingSkillId(null);
      setShowAddForm(false);
      setFeedback(
        editingSkillId
          ? isEn
            ? "Skill updated in database."
            : "تم تحديث المهارة في قاعدة البيانات بنجاح."
          : isEn
            ? "Skill added to database."
            : "تمت إضافة المهارة في قاعدة البيانات بنجاح.",
      );
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to save skill.",
          "تعذر حفظ المهارة.",
        ),
      );
    } finally {
      setSavingSkill(false);
    }
  }

  async function handleDeleteSkill(skillId: string) {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/instructor/skills/${skillId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to delete skill.",
            "تعذر حذف المهارة.",
          ),
        );
      }
      setFeedback(isEn ? "Skill deleted." : "تم حذف المهارة بنجاح.");
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to delete skill.",
          "تعذر حذف المهارة.",
        ),
      );
    }
  }

  function toggleId(
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    id: string,
  ) {
    setter((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSaveTopic(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = topicName.trim();
    if (!trimmed || savingTopic) return;

    setSavingTopic(true);
    setError(null);
    setFeedback(null);

    try {
      const endpoint = editingTopicId
        ? `/api/instructor/topics/${editingTopicId}`
        : "/api/instructor/topics";
      const method = editingTopicId ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: trimmed,
          description: topicDescription.trim() || null,
          skillId: topicSkillId !== "none" ? Number(topicSkillId) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to save topic.",
            "تعذر حفظ الموضوع.",
          ),
        );
      }

      setTopicName("");
      setTopicDescription("");
      setTopicSkillId("none");
      setEditingTopicId(null);
      setShowTopicForm(false);
      setFeedback(
        editingTopicId
          ? isEn
            ? "Topic updated in database."
            : "تم تحديث الموضوع في قاعدة البيانات بنجاح."
          : isEn
            ? "Topic added to database."
            : "تمت إضافة الموضوع في قاعدة البيانات بنجاح.",
      );
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to save topic.",
          "تعذر حفظ الموضوع.",
        ),
      );
    } finally {
      setSavingTopic(false);
    }
  }

  async function handleDeleteTopic(topicId: string) {
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(`/api/instructor/topics/${topicId}`, {
        method: "DELETE",
        credentials: "include",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to delete topic.",
            "تعذر حذف الموضوع.",
          ),
        );
      }
      setFeedback(isEn ? "Topic deleted." : "تم حذف الموضوع بنجاح.");
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to delete topic.",
          "تعذر حذف الموضوع.",
        ),
      );
    }
  }

  async function handleSaveCourseSkills() {
    if (!selectedCourseId || savingCourseLinks) return;
    setSavingCourseLinks(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/courses/${selectedCourseId}/skills`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            skillIds: draftCourseSkillIds.map(Number),
            topicIds: draftCourseTopicIds.map(Number),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to save course skills and topics.",
            "تعذر حفظ ربط المهارات والموضوعات بالدورة.",
          ),
        );
      }
      setFeedback(
        isEn
          ? "Course skills and topics saved to database."
          : "تم حفظ ربط المهارات والموضوعات بالدورة في قاعدة البيانات.",
      );
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to save course skills and topics.",
          "تعذر حفظ ربط المهارات والموضوعات بالدورة.",
        ),
      );
    } finally {
      setSavingCourseLinks(false);
    }
  }

  async function handleSaveModuleLinks() {
    if (!selectedModuleId || savingModuleLinks) return;
    setSavingModuleLinks(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/modules/${selectedModuleId}/skills`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            skillIds: draftModuleSkillIds.map(Number),
            topicIds: draftModuleTopicIds.map(Number),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to save module skills and topics.",
            "تعذر حفظ ربط المهارات والموضوعات بالوحدة.",
          ),
        );
      }
      setFeedback(
        isEn
          ? "Module skills and topics saved to database."
          : "تم حفظ ربط المهارات والموضوعات بالوحدة في قاعدة البيانات.",
      );
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to save module skills and topics.",
          "تعذر حفظ ربط المهارات والموضوعات بالوحدة.",
        ),
      );
    } finally {
      setSavingModuleLinks(false);
    }
  }

  async function handleSaveLessonTopicAndSkills() {
    if (!selectedLessonId || savingLessonLinks) return;
    setSavingLessonLinks(true);
    setError(null);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/instructor/lessons/${selectedLessonId}/skills`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            topic: lessonTopicInput.trim() || null,
            skillIds: draftLessonSkillIds.map(Number),
            topicIds: draftLessonTopicIds.map(Number),
          }),
        },
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(
          localizeApiError(
            data.message,
            isEn,
            "Failed to update lesson topic and skills.",
            "تعذر تحديث موضوع الدرس ومهاراته.",
          ),
        );
      }
      setFeedback(
        isEn
          ? "Lesson topic and skills saved to database."
          : "تم حفظ موضوع الدرس ومهاراته في قاعدة البيانات.",
      );
      await loadWorkspace();
    } catch (err) {
      setError(
        localizeApiError(
          err instanceof Error ? err.message : "",
          isEn,
          "Failed to update lesson topic and skills.",
          "تعذر تحديث موضوع الدرس ومهاراته.",
        ),
      );
    } finally {
      setSavingLessonLinks(false);
    }
  }

  return (
    <div dir={isRTL ? "rtl" : "ltr"} className="space-y-6">
      <PageHeader
        title={isEn ? "Skills & Topics Management" : "إدارة المهارات والموضوعات"}
        description={
          isEn
            ? "Add learning skills, link them to your courses and lessons, and assign topics to individual lessons."
            : "أضف المهارات التعليمية واربطها بالدورات والدروس، وحدد الموضوع المرتبط بكل درس."
        }
        breadcrumbItems={[
          { label: isEn ? "Instructor" : "لوحة المدرب", href: "/instructor" },
          { label: isEn ? "Skills & Topics" : "المهارات والموضوعات" },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <InstructorBackButton fallbackHref="/instructor" />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setEditingTopicId(null);
                setTopicName("");
                setTopicDescription("");
                setTopicSkillId(skills[0]?.id ?? "none");
                setShowTopicForm((prev) => !prev);
              }}
              className="gap-2"
            >
              <Tag className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Add New Topic" : "إضافة موضوع جديد"}</span>
            </Button>
            <Button
              type="button"
              onClick={() => {
                setEditingSkillId(null);
                setSkillName("");
                setSkillCategory("");
                setSkillDescription("");
                setSkillLevel("intermediate");
                setShowAddForm((prev) => !prev);
              }}
              className="gap-2 bg-[var(--color-primary)] text-white hover:bg-[var(--color-primary-hover)]"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{isEn ? "Add New Skill" : "إضافة مهارة جديدة"}</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-500"
        >
          {error}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{feedback}</span>
        </div>
      )}

      {showAddForm && (
        <Card className="border-[var(--color-primary)]/30">
          <CardHeader>
            <CardTitle className="text-base">
              {editingSkillId
                ? isEn
                  ? "Edit Skill"
                  : "تعديل المهارة"
                : isEn
                  ? "Add New Skill"
                  : "إضافة مهارة جديدة"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveSkill}
              className="grid grid-cols-1 items-end gap-4 sm:grid-cols-12"
            >
              <div className="space-y-1.5 sm:col-span-5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Skill Name" : "اسم المهارة"}
                </label>
                <Input
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g. Relational Database Design"
                      : "مثال: تصميم قواعد البيانات العلائقية"
                  }
                  disabled={savingSkill}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-4">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Category" : "التصنيف"}
                </label>
                <Input
                  value={skillCategory}
                  onChange={(e) => setSkillCategory(e.target.value)}
                  placeholder={
                    isEn ? "e.g. Databases, Programming" : "مثال: قواعد البيانات"
                  }
                  disabled={savingSkill}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-3">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Level" : "المستوى"}
                </label>
                <Select
                  value={skillLevel}
                  onValueChange={(v) => setSkillLevel(v as SkillLevel)}
                  disabled={savingSkill}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="beginner">
                      {isEn ? "Beginner" : "مبتدئ"}
                    </SelectItem>
                    <SelectItem value="intermediate">
                      {isEn ? "Intermediate" : "متوسط"}
                    </SelectItem>
                    <SelectItem value="advanced">
                      {isEn ? "Advanced" : "متقدم"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-9">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Description" : "الوصف"}
                </label>
                <Input
                  value={skillDescription}
                  onChange={(e) => setSkillDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? "Briefly describe what learners master with this skill..."
                      : "صف بإيجاز ما يتقنه الطالب في هذه المهارة..."
                  }
                  disabled={savingSkill}
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-3">
                <Button type="submit" className="flex-1" disabled={savingSkill}>
                  {savingSkill
                    ? isEn
                      ? "Saving..."
                      : "جارٍ الحفظ..."
                    : isEn
                      ? "Save"
                      : "حفظ"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingSkill}
                  onClick={() => {
                    setShowAddForm(false);
                    setEditingSkillId(null);
                  }}
                >
                  {isEn ? "Cancel" : "إلغاء"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {showTopicForm && (
        <Card className="border-[var(--color-primary)]/30">
          <CardHeader>
            <CardTitle className="text-base">
              {editingTopicId
                ? isEn
                  ? "Edit Topic"
                  : "تعديل الموضوع"
                : isEn
                  ? "Add New Topic"
                  : "إضافة موضوع جديد"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={handleSaveTopic}
              className="grid grid-cols-1 items-end gap-4 sm:grid-cols-12"
            >
              <div className="space-y-1.5 sm:col-span-5">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Topic Name" : "اسم الموضوع"}
                </label>
                <Input
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  placeholder={
                    isEn
                      ? "e.g. Normalization & Third Normal Form"
                      : "مثال: تسوية الجداول والنموذج الثالث"
                  }
                  disabled={savingTopic}
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-4">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Linked Skill" : "المهارة المرتبطة"}
                </label>
                <Select
                  value={topicSkillId}
                  onValueChange={setTopicSkillId}
                  disabled={savingTopic}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">
                      {isEn ? "Unassigned" : "بدون ربط محدد"}
                    </SelectItem>
                    {skills.map((skill) => (
                      <SelectItem key={skill.id} value={skill.id}>
                        {skill.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 sm:col-span-9">
                <label className="block text-sm font-medium text-[var(--color-text)]">
                  {isEn ? "Topic Description" : "وصف الموضوع"}
                </label>
                <Input
                  value={topicDescription}
                  onChange={(e) => setTopicDescription(e.target.value)}
                  placeholder={
                    isEn
                      ? "Optional notes about this topic..."
                      : "وصف مختصر للموضوع (اختياري)..."
                  }
                  disabled={savingTopic}
                />
              </div>
              <div className="flex items-center gap-2 sm:col-span-3">
                <Button type="submit" className="flex-1" disabled={savingTopic}>
                  {savingTopic
                    ? isEn
                      ? "Saving..."
                      : "جارٍ الحفظ..."
                    : isEn
                      ? "Save"
                      : "حفظ"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingTopic}
                  onClick={() => {
                    setShowTopicForm(false);
                    setEditingTopicId(null);
                  }}
                >
                  {isEn ? "Cancel" : "إلغاء"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <Skeleton className="h-80 w-full rounded-xl" />
      ) : (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Left Column: Skills & Topics Lists (7 cols) */}
          <div className="space-y-6 lg:col-span-7">
            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>{isEn ? "Skills List" : "قائمة المهارات"}</span>
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {isEn ? `${skills.length} skills` : `${skills.length} مهارات`}
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                {skills.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Sparkles}
                      title={
                        isEn ? "No skills added yet" : "لا توجد مهارات مضافة بعد"
                      }
                      description={
                        isEn
                          ? "Add your first learning skill to link it to courses and lessons."
                          : "أضف أول مهارة تعليمية لربطها بالدورات والدروس."
                      }
                      actionLabel={isEn ? "Add New Skill" : "إضافة مهارة جديدة"}
                      onAction={() => setShowAddForm(true)}
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {skills.map((skill) => {
                      const meta = LEVEL_META[skill.level];
                      return (
                        <div
                          key={skill.id}
                          className="flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-[var(--color-surface-elevated)]/40"
                        >
                          <div className="space-y-1.5">
                            <p className="font-medium text-[var(--color-text)]">
                              {skill.name}
                            </p>
                            {skill.description && (
                              <p className="text-xs text-[var(--color-text-secondary)]">
                                {skill.description}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={meta.variant}>
                                {isEn ? meta.en : meta.ar}
                              </Badge>
                              {skill.category && (
                                <Badge variant="outline">{skill.category}</Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingSkillId(skill.id);
                                setSkillName(skill.name);
                                setSkillCategory(skill.category ?? "");
                                setSkillDescription(skill.description ?? "");
                                setSkillLevel(skill.level);
                                setShowAddForm(true);
                              }}
                              aria-label={isEn ? "Edit skill" : "تعديل المهارة"}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                              onClick={() => handleDeleteSkill(skill.id)}
                              aria-label={isEn ? "Delete skill" : "حذف المهارة"}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-surface-elevated)]/60 py-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Tag className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>{isEn ? "Topics List" : "قائمة الموضوعات"}</span>
                </CardTitle>
                <Badge variant="secondary" className="tabular-nums">
                  {isEn ? `${topics.length} topics` : `${topics.length} موضوعات`}
                </Badge>
              </CardHeader>
              <CardContent className="p-0">
                {topics.length === 0 ? (
                  <div className="p-6">
                    <EmptyState
                      icon={Tag}
                      title={
                        isEn ? "No topics added yet" : "لا توجد موضوعات مضافة بعد"
                      }
                      description={
                        isEn
                          ? "Create topics, link each to a skill, and assign them to courses, modules, and lessons."
                          : "أنشئ موضوعات واربطها بالمهارات المناسبة ثم بالدورات والوحدات والدروس."
                      }
                      actionLabel={isEn ? "Add New Topic" : "إضافة موضوع جديد"}
                      onAction={() => {
                        setEditingTopicId(null);
                        setTopicName("");
                        setTopicDescription("");
                        setTopicSkillId(skills[0]?.id ?? "none");
                        setShowTopicForm(true);
                      }}
                    />
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]">
                    {topics.map((topic) => (
                      <div
                        key={topic.id}
                        className="flex items-start justify-between gap-4 px-5 py-4 transition-colors hover:bg-[var(--color-surface-elevated)]/40"
                      >
                        <div className="space-y-1.5">
                          <p className="font-medium text-[var(--color-text)]">
                            {topic.name}
                          </p>
                          {topic.description && (
                            <p className="text-xs text-[var(--color-text-secondary)]">
                              {topic.description}
                            </p>
                          )}
                          <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant={topic.skillName ? "default" : "secondary"}>
                              {topic.skillName
                                ? isEn
                                  ? `Skill: ${topic.skillName}`
                                  : `المهارة: ${topic.skillName}`
                                : isEn
                                  ? "Unassigned skill"
                                  : "غير مرتبط بمهارة"}
                            </Badge>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingTopicId(topic.id);
                              setTopicName(topic.name);
                              setTopicDescription(topic.description ?? "");
                              setTopicSkillId(topic.skillId ?? "none");
                              setShowTopicForm(true);
                            }}
                            aria-label={isEn ? "Edit topic" : "تعديل الموضوع"}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                            onClick={() => handleDeleteTopic(topic.id)}
                            aria-label={isEn ? "Delete topic" : "حذف الموضوع"}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Link Skills to Course & Topics/Skills to Lessons (5 cols) */}
          <div className="space-y-6 lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Link2 className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>
                    {isEn ? "Link Skills to Course" : "ربط المهارات بالدورة"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {courses.length === 0 ? (
                  <EmptyState
                    icon={BookOpen}
                    title={isEn ? "No courses found" : "لا توجد دورات متاحة"}
                    description={
                      isEn
                        ? "Create a course first to link skills."
                        : "أنشئ دورة أولًا لتتمكن من ربط المهارات بها."
                    }
                    actionLabel={isEn ? "Create Course" : "إنشاء دورة جديدة"}
                    onAction={() => {
                      window.location.href = "/instructor/my-courses/create";
                    }}
                  />
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                        {isEn ? "Select Course" : "اختر الدورة"}
                      </label>
                      <Select
                        value={selectedCourseId}
                        onValueChange={setSelectedCourseId}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {courses.map((course) => (
                            <SelectItem key={course.id} value={course.id}>
                              {course.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {skills.length === 0 && topics.length === 0 ? (
                      <p className="text-sm text-[var(--color-text-muted)]">
                        {isEn
                          ? "Add skills or topics from the lists on the left to link them here."
                          : "أضف مهارات أو موضوعات من القوائم الجانبية لربطها بهذه الدورة."}
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {skills.length > 0 && (
                          <div className="space-y-2">
                            <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                              {isEn ? "Course Skills" : "مهارات الدورة"}
                            </span>
                            {skills.map((skill) => (
                              <label
                                key={skill.id}
                                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                              >
                                <input
                                  type="checkbox"
                                  checked={draftCourseSkillIds.includes(skill.id)}
                                  onChange={() =>
                                    toggleId(setDraftCourseSkillIds, skill.id)
                                  }
                                  className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                                />
                                <span className="text-[var(--color-text)]">
                                  {skill.name}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                        {topics.length > 0 && (
                          <div className="space-y-2">
                            <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                              {isEn ? "Course Topics" : "موضوعات الدورة"}
                            </span>
                            {topics.map((topic) => (
                              <label
                                key={topic.id}
                                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                              >
                                <input
                                  type="checkbox"
                                  checked={draftCourseTopicIds.includes(topic.id)}
                                  onChange={() =>
                                    toggleId(setDraftCourseTopicIds, topic.id)
                                  }
                                  className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                                />
                                <span className="text-[var(--color-text)]">
                                  {topic.name}
                                </span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    <Button
                      type="button"
                      onClick={handleSaveCourseSkills}
                      disabled={!selectedCourseId || savingCourseLinks}
                      className="w-full"
                    >
                      {savingCourseLinks
                        ? isEn
                          ? "Saving..."
                          : "جارٍ الحفظ..."
                        : isEn
                          ? "Save Course Skills & Topics"
                          : "حفظ ربط المهارات والموضوعات بالدورة"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Layers className="h-4 w-4 text-[var(--color-primary)]" />
                  <span>
                    {isEn
                      ? "Link Skills & Topics to Module"
                      : "ربط المهارات والموضوعات بالوحدة"}
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {modules.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-muted)]">
                    {isEn
                      ? "No modules found in the selected course yet."
                      : "لا توجد وحدات في الدورة المختارة بعد."}
                  </p>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                        {isEn ? "Select Module" : "اختر الوحدة"}
                      </label>
                      <Select
                        value={selectedModuleId}
                        onValueChange={setSelectedModuleId}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {modules.map((mod) => (
                            <SelectItem key={mod.id} value={mod.id}>
                              {mod.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    {skills.length > 0 && (
                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {isEn ? "Module Skills" : "مهارات الوحدة"}
                        </span>
                        {skills.map((skill) => (
                          <label
                            key={skill.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                          >
                            <input
                              type="checkbox"
                              checked={draftModuleSkillIds.includes(skill.id)}
                              onChange={() =>
                                toggleId(setDraftModuleSkillIds, skill.id)
                              }
                              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                            />
                            <span className="text-[var(--color-text)]">
                              {skill.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    {topics.length > 0 && (
                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {isEn ? "Module Topics" : "موضوعات الوحدة"}
                        </span>
                        {topics.map((topic) => (
                          <label
                            key={topic.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                          >
                            <input
                              type="checkbox"
                              checked={draftModuleTopicIds.includes(topic.id)}
                              onChange={() =>
                                toggleId(setDraftModuleTopicIds, topic.id)
                              }
                              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                            />
                            <span className="text-[var(--color-text)]">
                              {topic.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSaveModuleLinks}
                      disabled={!selectedModuleId || savingModuleLinks}
                      className="w-full"
                    >
                      {savingModuleLinks
                        ? isEn
                          ? "Saving..."
                          : "جارٍ الحفظ..."
                        : isEn
                          ? "Save Module Skills & Topics"
                          : "حفظ ربط المهارات والموضوعات بالوحدة"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  {isEn
                    ? "Lesson Topic & Skills"
                    : "ربط الموضوعات والمهارات بالدروس"}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {lessons.length === 0 ? (
                  <div className="space-y-2 text-sm text-[var(--color-text-muted)]">
                    <p>
                      {isEn
                        ? "No lessons found in the selected course yet."
                        : "لا توجد دروس في الدورة المختارة بعد."}
                    </p>
                    {selectedCourseId && (
                      <Link
                        href={`/instructor/my-courses/${selectedCourseId}/modules`}
                        className="inline-block text-[var(--color-primary)] hover:underline"
                      >
                        {isEn ? "Manage Course Modules" : "إدارة وحدات الدورة"}
                      </Link>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                        {isEn ? "Select Lesson" : "اختر الدرس"}
                      </label>
                      <Select
                        value={selectedLessonId}
                        onValueChange={setSelectedLessonId}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {lessons.map((lesson) => (
                            <SelectItem key={lesson.id} value={lesson.id}>
                              {lesson.moduleTitle} — {lesson.title}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-sm font-medium text-[var(--color-text-secondary)]">
                        {isEn ? "Lesson Topic Summary (Optional)" : "ملخص موضوع الدرس (اختياري)"}
                      </label>
                      <Input
                        value={lessonTopicInput}
                        onChange={(e) => setLessonTopicInput(e.target.value)}
                        placeholder={
                          isEn
                            ? "Enter the lesson topic..."
                            : "أدخل الموضوع المرتبط بالدرس..."
                        }
                      />
                    </div>

                    {topics.length > 0 && (
                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {isEn
                            ? "Topics Covered in This Lesson"
                            : "الموضوعات المرتبطة بهذا الدرس"}
                        </span>
                        {topics.map((topic) => (
                          <label
                            key={topic.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                          >
                            <input
                              type="checkbox"
                              checked={draftLessonTopicIds.includes(topic.id)}
                              onChange={() =>
                                toggleId(setDraftLessonTopicIds, topic.id)
                              }
                              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                            />
                            <span className="text-[var(--color-text)]">
                              {topic.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    {skills.length > 0 && (
                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[var(--color-text-secondary)]">
                          {isEn
                            ? "Skills Developed in This Lesson"
                            : "المهارات التي يطوّرها هذا الدرس"}
                        </span>
                        {skills.map((skill) => (
                          <label
                            key={skill.id}
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[var(--color-border)] px-3 py-2 text-sm hover:bg-[var(--color-surface-elevated)]"
                          >
                            <input
                              type="checkbox"
                              checked={draftLessonSkillIds.includes(skill.id)}
                              onChange={() =>
                                toggleId(setDraftLessonSkillIds, skill.id)
                              }
                              className="h-4 w-4 rounded border-[var(--color-border)] accent-[var(--color-primary)]"
                            />
                            <span className="text-[var(--color-text)]">
                              {skill.name}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSaveLessonTopicAndSkills}
                      disabled={!selectedLessonId || savingLessonLinks}
                      className="w-full"
                    >
                      {savingLessonLinks
                        ? isEn
                          ? "Saving..."
                          : "جارٍ الحفظ..."
                        : isEn
                          ? "Save Lesson Topic & Skills"
                          : "حفظ موضوع الدرس ومهاراته"}
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
