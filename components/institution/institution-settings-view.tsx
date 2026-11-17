"use client";

import React, { useState, useEffect } from "react";
import {
  Building2,
  Save,
  CheckCircle,
  AlertCircle,
  Phone,
  Mail,
  Globe,
  MapPin,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui";
import type { InstitutionProfileData } from "@/types/institution";

export function InstitutionSettingsView() {
  const [profile, setProfile] = useState<InstitutionProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    name: "",
    contactPersonName: "",
    commercialRegistryNo: "",
    phone: "",
    address: "",
    website: "",
    description: "",
  });

  useEffect(() => {
    async function loadProfile() {
      try {
        setLoading(true);
        const res = await fetch("/api/institution/profile");
        const data = await res.json();
        if (data.success && data.profile) {
          setProfile(data.profile);
          setFormData({
            name: data.profile.name || "",
            contactPersonName: data.profile.contactPersonName || "",
            commercialRegistryNo: data.profile.commercialRegistryNo || "",
            phone: data.profile.phone || "",
            address: data.profile.address || "",
            website: data.profile.website || "",
            description: data.profile.description || "",
          });
        }
      } catch (err) {
        console.error("Profile load error:", err);
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    try {
      setSaving(true);
      setMessage(null);
      const res = await fetch("/api/institution/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (data.success) {
        setMessage("تم حفظ وتحديث بيانات المؤسسة بنجاح!");
        setTimeout(() => setMessage(null), 4000);
      }
    } catch (err) {
      console.error("Profile update error:", err);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="p-12 text-center text-slate-500">جاري تحميل بيانات المؤسسة...</div>;
  }

  return (
    <div className="max-w-4xl space-y-6">
      {message && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-emerald-800 text-sm font-bold flex items-center gap-2">
          <CheckCircle className="h-5 w-5 text-emerald-600" />
          <span>{message}</span>
        </div>
      )}

      {/* Overview Card */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <CardTitle className="text-lg font-bold text-slate-900">
                {formData.name || "المؤسسة التعليمية"}
              </CardTitle>
              <p className="text-xs text-slate-500">
                رقم السجل التجاري / الترخيص: {formData.commercialRegistryNo || "قيد التوثيق"}
              </p>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">اسم المؤسسة الرسمي *</label>
                <Input
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="اسم الأكاديمية أو المؤسسة"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الشخص المسؤول / المدير المفوض *</label>
                <Input
                  required
                  value={formData.contactPersonName}
                  onChange={(e) => setFormData({ ...formData, contactPersonName: e.target.value })}
                  placeholder="اسم المفوض الإداري"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">رقم السجل التجاري / الترخيص</label>
                <Input
                  value={formData.commercialRegistryNo}
                  onChange={(e) => setFormData({ ...formData, commercialRegistryNo: e.target.value })}
                  placeholder="CR-2026-XXXX"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">هاتف التواصل الرسمي</label>
                <Input
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="+967 1 XXXXXX"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">العنوان والمقر الرئيسي</label>
                <Input
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="المدينة، الشارع، المبنى"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">الموقع الإلكتروني</label>
                <Input
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://..."
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">نبذة تعريفية عن المؤسسة</label>
              <textarea
                rows={4}
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="أهداف المؤسسة ومجالات التدريب والاعتمادات..."
                className="w-full rounded-md border border-slate-200 p-2.5 text-xs text-slate-800 outline-none focus:border-blue-500"
              />
            </div>

            <div className="pt-4 border-t border-slate-100 flex justify-end">
              <Button
                type="submit"
                disabled={saving}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                <Save className="ml-2 h-4 w-4" />
                {saving ? "جاري الحفظ..." : "حفظ التعديلات"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
