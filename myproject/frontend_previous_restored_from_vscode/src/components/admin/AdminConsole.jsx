import { useMemo, useState } from "react";
import ModelAdmin from "./ModelAdmin";

export default function AdminConsole({ title, subtitle, sections }) {
  const [activeKey, setActiveKey] = useState(sections[0]?.key);
  const activeSection = useMemo(
    () => sections.find((s) => s.key === activeKey) || sections[0],
    [sections, activeKey]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <aside className="lg:col-span-1 bg-slate-900/70 border border-white/5 rounded-2xl p-4 space-y-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-400">{subtitle}</p>
          <h2 className="text-lg font-black text-white uppercase tracking-widest">{title}</h2>
        </div>
        <div className="space-y-2">
          {sections.map((section) => (
            <button
              key={section.key}
              onClick={() => setActiveKey(section.key)}
              className={`w-full text-left px-3 py-2 rounded-xl text-[10px] uppercase tracking-widest transition ${
                section.key === activeKey
                  ? "bg-white text-slate-900"
                  : "bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              {section.label}
            </button>
          ))}
        </div>
      </aside>

      <div className="lg:col-span-3">
        {activeSection && (
          <ModelAdmin
            title={activeSection.label}
            endpoint={activeSection.endpoint}
            fields={activeSection.fields}
            listFields={activeSection.listFields}
          />
        )}
      </div>
    </div>
  );
}
