"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { SUPPORTED_CURRENCIES } from "@/lib/utils";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";
import { Loader2, ChevronLeft, MapPin, Plus, X, LayoutTemplate, Home, Building2, Building, Palmtree, Briefcase, Store, Warehouse, Hammer, Archive, HelpCircle, type LucideIcon } from "lucide-react";
import { PROPERTY_TYPES, presetRooms, type PropertyType } from "@/lib/property-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type LocationTemplate = { id: string; name: string; description: string | null; items: { id: string; name: string }[] };

const TYPE_ICONS: Record<PropertyType, LucideIcon> = {
  house: Home,
  apartment: Building2,
  townhouse: Building,
  holidayHome: Palmtree,
  office: Briefcase,
  retail: Store,
  warehouse: Warehouse,
  shed: Hammer,
  storageUnit: Archive,
  other: HelpCircle,
};

export default function OnboardingPage() {
  const t = useTranslations("onboarding");
  const tCommon = useTranslations("common");
  const tAssets = useTranslations("assets");
  const tProperties = useTranslations("properties");
  const tLocationEditor = useTranslations("locationEditor");

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [language, setLanguage] = useState("en");
  const [currency, setCurrency] = useState("USD");
  const [propertyName, setPropertyName] = useState("");
  const [propertyAddress, setPropertyAddress] = useState("");
  const [propertyType, setPropertyType] = useState<PropertyType | null>(null);
  // Type + language the room list was last pre-filled for, so going Back and
  // Next again keeps the user's edits unless they changed the type/language.
  const [prefilledFor, setPrefilledFor] = useState<string | null>(null);
  const [roomNames, setRoomNames] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [templates, setTemplates] = useState<LocationTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  useEffect(() => {
    if (step === 3) {
      fetch("/api/location-templates")
        .then((r) => r.json())
        .then((data: LocationTemplate[]) => {
          if (Array.isArray(data)) setTemplates(data);
        })
        .catch(() => {});
    }
  }, [step]);

  function applyTemplate(tmpl: LocationTemplate) {
    setSelectedTemplateId(tmpl.id);
    setRoomNames(tmpl.items.map((i) => i.name));
  }

  function clearTemplate() {
    setSelectedTemplateId(null);
    setRoomNames(presetRooms(propertyType, language));
  }

  async function handleStep2Next() {
    // A property is required: every account needs one to file items under.
    if (!propertyName.trim()) return;
    // Pre-fill rooms with the preset for the chosen type, in the language
    // picked on step 1 (room names are stored as data in that language).
    const key = `${propertyType ?? ""}:${language}`;
    if (key !== prefilledFor) {
      setRoomNames(presetRooms(propertyType, language));
      setSelectedTemplateId(null);
      setPrefilledFor(key);
    }
    setError("");
    setStep(3);
  }

  // "rooms": create property + rooms; "skipRooms": property only (rooms can be added later).
  async function handleFinish(mode: "rooms" | "skipRooms") {
    setSaving(true);
    setError("");
    try {
      // Create the property (with its type and rooms) in one request. Done
      // here rather than on step 2, so going Back never creates a duplicate.
      if (propertyName.trim()) {
        const propRes = await fetch("/api/properties", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: propertyName.trim(),
            address: propertyAddress.trim() || null,
            type: propertyType,
            isDefault: true,
            fromOnboarding: true,
            locations: mode === "skipRooms" ? [] : roomNames.filter((n) => n.trim()),
          }),
        });
        if (!propRes.ok) {
          const data = await propRes.json().catch(() => ({}));
          setError(data.error ?? t("errorCreateLocation"));
          setSaving(false);
          return;
        }
      }

      // Mark onboarding complete and save language/currency
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, currency }),
      });
      if (!res.ok) {
        const data = await res.json();
        setError(data.error ?? tCommon("somethingWentWrong"));
        setSaving(false);
        return;
      }
      // Hard reload so next-intl picks up the new locale cookie and layout re-checks onboardingComplete
      window.location.href = "/assets?welcome=1";
    } catch {
      setError(tCommon("somethingWentWrong"));
      setSaving(false);
    }
  }

  function updateRoom(index: number, value: string) {
    setRoomNames((prev) => prev.map((n, i) => (i === index ? value : n)));
  }

  function removeRoom(index: number) {
    setRoomNames((prev) => prev.filter((_, i) => i !== index));
  }

  function addRoom() {
    setRoomNames((prev) => [...prev, ""]);
  }

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-[#0f1923] flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border-t-4 border-blue-600 p-8 w-full max-w-md">
        {/* Logo / app name */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#1e2d40] mb-4 shadow-md">
            <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
          </div>
          {step === 1 ? (
            <>
              <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white">{t("heading")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{t("subheading")}</p>
            </>
          ) : step === 2 ? (
            <>
              <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white">{t("property.heading")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{t("property.subheading")}</p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold font-display text-gray-900 dark:text-white">{tAssets("emptyState.addRoomsTitle")}</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-2 leading-relaxed">{t("locations.subheading")}</p>
            </>
          )}
        </div>

        {/* Step indicators */}
        <div className="flex items-center justify-center gap-1.5 mb-6">
          <div className={`h-1.5 rounded-full transition-all ${step === 1 ? "w-8 bg-blue-600" : "w-4 bg-blue-200 dark:bg-blue-800"}`} />
          <div className={`h-1.5 rounded-full transition-all ${step === 2 ? "w-8 bg-blue-600" : step > 2 ? "w-4 bg-blue-200 dark:bg-blue-800" : "w-4 bg-gray-200 dark:bg-gray-700"}`} />
          <div className={`h-1.5 rounded-full transition-all ${step === 3 ? "w-8 bg-blue-600" : "w-4 bg-gray-200 dark:bg-gray-700"}`} />
        </div>

        {step === 1 && (
          <div className="space-y-5">
            {/* Language */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">{tCommon("language")}</Label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.flag} {l.name}</option>
                ))}
              </select>
            </div>

            {/* Currency */}
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-gray-700 dark:text-gray-300">{tCommon("currency")}</Label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full h-10 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-sm text-gray-900 dark:text-gray-100 px-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.code} — {c.name}</option>
                ))}
              </select>
            </div>

            <Button onClick={() => setStep(2)} className="w-full h-10 mt-2">
              {t("next")}
            </Button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            {/* Property name */}
            <div className="space-y-1.5">
              <Label htmlFor="property-name" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("property.nameLabel")}
              </Label>
              <Input
                id="property-name"
                value={propertyName}
                onChange={(e) => setPropertyName(e.target.value)}
                placeholder={t("property.namePlaceholder")}
                maxLength={100}
                className="h-10"
                autoFocus
                onKeyDown={(e) => { if (e.key === "Enter") handleStep2Next(); }}
              />
            </div>

            {/* Address (optional) */}
            <div className="space-y-1.5">
              <Label htmlFor="property-address" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {tProperties("addressLabel")}
              </Label>
              <Input
                id="property-address"
                value={propertyAddress}
                onChange={(e) => setPropertyAddress(e.target.value)}
                placeholder={t("property.addressPlaceholder")}
                maxLength={500}
                className="h-10"
              />
            </div>

            {/* Property type */}
            <div className="space-y-1.5">
              <Label id="property-type-label" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {t("property.typeLabel")}
              </Label>
              <div role="radiogroup" aria-labelledby="property-type-label" className="grid grid-cols-2 gap-2">
                {PROPERTY_TYPES.map((type) => {
                  const Icon = TYPE_ICONS[type];
                  const selected = propertyType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPropertyType(selected ? null : type)}
                      className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm text-left transition-colors ${
                        selected
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                          : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      <Icon className="w-4 h-4 flex-shrink-0" aria-hidden="true" />
                      <span className="leading-tight">{t(`property.types.${type}`)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <Button
              onClick={handleStep2Next}
              disabled={saving || !propertyName.trim()}
              className="w-full h-10"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />{t("saving")}</>
              ) : (
                t("next")
              )}
            </Button>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />{t("back")}
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            {propertyType && propertyType !== "other" && !selectedTemplateId && roomNames.length > 0 && (
              <p className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                {(() => { const Icon = TYPE_ICONS[propertyType]; return <Icon className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true" />; })()}
                {t("locations.presetNote")}
              </p>
            )}

            {/* Template picker */}
            {templates.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 flex items-center gap-1.5">
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  {t("locations.templateHeading")}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {templates.map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => selectedTemplateId === tmpl.id ? clearTemplate() : applyTemplate(tmpl)}
                      className={`text-left px-3 py-2.5 rounded-lg border text-sm transition-colors ${
                        selectedTemplateId === tmpl.id
                          ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300"
                          : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600 text-gray-700 dark:text-gray-300"
                      }`}
                    >
                      <p className="font-medium leading-tight">{tmpl.name}</p>
                      {tmpl.description && (
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5 leading-tight">{tmpl.description}</p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Editable room list */}
            <div className="space-y-2">
              {roomNames.length > 0 && roomNames.map((name, i) => (
                <div key={i} className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" aria-hidden="true" />
                  <Input
                    value={name}
                    onChange={(e) => updateRoom(i, e.target.value)}
                    placeholder={t("locations.roomPlaceholder")}
                    maxLength={100}
                    className="h-10 flex-1"
                    autoFocus={i === 0 && roomNames.length > 0}
                  />
                  <button
                    type="button"
                    onClick={() => removeRoom(i)}
                    className="p-1.5 text-gray-400 hover:text-red-500 dark:hover:text-red-400 rounded transition-colors flex-shrink-0"
                    aria-label={t("locations.removeRoom")}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={addRoom}
                className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:underline mt-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {roomNames.length === 0 ? tLocationEditor("addPlaceholder") : t("locations.addAnother")}
              </button>
            </div>

            {error && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{error}</p>}

            <Button
              onClick={() => handleFinish("rooms")}
              disabled={saving}
              className="w-full h-10"
            >
              {saving ? (
                <><Loader2 className="w-4 h-4 animate-spin me-2" aria-hidden="true" />{t("saving")}</>
              ) : (
                t("getStarted")
              )}
            </Button>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="flex items-center gap-1 text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5 rtl:rotate-180" aria-hidden="true" />{t("back")}
              </button>
              <button
                type="button"
                onClick={() => handleFinish("skipRooms")}
                disabled={saving}
                className="text-xs text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 transition-colors disabled:opacity-40"
              >
                {t("locations.skipLink")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
