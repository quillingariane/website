"use client";

import { useState } from "react";
import { X } from "lucide-react";
import {
  BUILD_MODES,
  ClassId,
  DOFUS_CLASSES,
  ElementKey,
  SLOT_DEFS,
  SlotKey,
} from "@/lib/dostuff/constants";
import type { BuildRecord, SlotItem } from "@/lib/dostuff/types";
import { ElementMultiSelect } from "./Badges";
import { useDoStuff } from "./DoStuffContext";
import ItemAutocomplete from "./ItemAutocomplete";

export default function BuildForm({
  defaultClassId = "iop",
  defaultElements = [],
  defaultLevel = 110,
  defaultLinkTarget = "",
  onCreated,
}: {
  defaultClassId?: ClassId;
  defaultElements?: ElementKey[];
  defaultLevel?: number;
  defaultLinkTarget?: string;
  onCreated?: (build: BuildRecord) => void;
}) {
  const { lang, t, profile, upsertBuild, linkBuildToMember, setStatusMsg } =
    useDoStuff();

  const [title, setTitle] = useState("");
  const [classId, setClassId] = useState<ClassId>(defaultClassId);
  const [elements, setElements] = useState<ElementKey[]>(defaultElements);
  const [level, setLevel] = useState<number>(defaultLevel);
  const [mode, setMode] = useState<string>("PvM");
  const [sourceUrl, setSourceUrl] = useState("");
  const [linkTarget, setLinkTarget] = useState(defaultLinkTarget);
  const [slots, setSlots] = useState<Partial<Record<SlotKey, SlotItem>>>({});

  const gearSlots = SLOT_DEFS.filter((s) => s.group === "gear");
  const mountPetSlots = SLOT_DEFS.filter((s) => s.group === "mountPet");
  const dofusSlots = SLOT_DEFS.filter((s) => s.group === "dofus");

  const handleSubmit = async () => {
    if (!title.trim() || Object.keys(slots).length === 0) {
      setStatusMsg(t.catalogue.missingFields);
      return;
    }

    const record: BuildRecord = {
      id: `manual:${crypto.randomUUID()}`,
      source: "manual",
      sourceUrl: sourceUrl.trim() || undefined,
      title: title.trim(),
      mode,
      level: Math.min(200, Math.max(1, Number(level) || 60)),
      classId,
      className: classId,
      elements,
      createdAt: new Date().toISOString(),
      slots,
    };

    await upsertBuild(record);
    if (linkTarget.includes("::")) {
      const [teamId, memberId] = linkTarget.split("::");
      linkBuildToMember(record.id, teamId, memberId);
    }

    setTitle("");
    setSourceUrl("");
    setSlots({});
    setStatusMsg(`${t.catalogue.openAfterCreate} (${record.title})`);
    onCreated?.(record);
  };

  const renderSlotRow = (slot: (typeof SLOT_DEFS)[number]) => {
    const equipped = slots[slot.key];
    return (
      <div
        key={slot.key}
        className="p-2.5 rounded-xl border border-border bg-background space-y-2"
      >
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>{lang === "fr" ? slot.fr : slot.en}</span>
          {equipped && (
            <button
              type="button"
              onClick={() =>
                setSlots((prev) => {
                  const next = { ...prev };
                  delete next[slot.key];
                  return next;
                })
              }
              className="hover:text-primary"
              aria-label={t.common.clear}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {equipped && (
          <div className="flex items-center gap-2 text-xs font-semibold truncate">
            {equipped.iconUrl && (
              <img
                src={equipped.iconUrl}
                alt=""
                className="w-5 h-5 object-contain shrink-0"
              />
            )}
            <span className="truncate">{equipped.name}</span>
          </div>
        )}

        <ItemAutocomplete
          slotFilter={slot.key}
          placeholder={lang === "fr" ? slot.fr : slot.en}
          onSelect={(item) => setSlots((prev) => ({ ...prev, [slot.key]: item }))}
        />
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={`${t.common.title} (ex: Fire 110 PvM)`}
          className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
        />

        <select
          value={classId}
          onChange={(e) => setClassId(e.target.value as ClassId)}
          className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
        >
          {DOFUS_CLASSES.map((c) => (
            <option key={c.id} value={c.id}>
              {lang === "fr" ? c.fr : c.en}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <input
            type="number"
            min={1}
            max={200}
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
            className="w-24 px-3 py-2 rounded-xl border border-border bg-background text-sm"
          />
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-border bg-background text-sm"
          >
            {BUILD_MODES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <select
          value={linkTarget}
          onChange={(e) => setLinkTarget(e.target.value)}
          className="px-3 py-2 rounded-xl border border-border bg-background text-sm"
        >
          <option value="">{t.catalogue.noneSelected}</option>
          {profile.teams.map((team) => (
            <optgroup key={team.id} label={team.name}>
              {team.members.map((m) => (
                <option key={m.id} value={`${team.id}::${m.id}`}>
                  {m.name}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <ElementMultiSelect value={elements} onChange={setElements} lang={lang} />
        <input
          value={sourceUrl}
          onChange={(e) => setSourceUrl(e.target.value)}
          placeholder={`https://d-bk.net/... (${t.common.optional})`}
          className="sm:ml-auto sm:w-72 px-3 py-1.5 rounded-xl border border-border bg-background text-xs"
        />
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t.catalogue.gearSlots} (9)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {gearSlots.map(renderSlotRow)}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t.catalogue.mountPetSlots} (1)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {mountPetSlots.map(renderSlotRow)}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {t.catalogue.dofusSlots} (6)
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {dofusSlots.map(renderSlotRow)}
        </div>
      </div>

      <button
        type="button"
        onClick={() => void handleSubmit()}
        className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 transition-opacity"
      >
        {t.catalogue.createBtn}
      </button>
    </div>
  );
}