export function StatCard({
  label,
  value,
  accent = "#12464B",
  icon,
}: {
  label: string;
  value: string | number;
  accent?: string;
  icon?: string;
}) {
  return (
    <div className="flex items-center gap-2.5 bg-white border border-line rounded-xl px-3 py-3">
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 text-white text-sm"
        style={{ background: accent }}
      >
        {icon}
      </div>
      <div>
        <div className="font-display font-bold text-[17px] leading-tight">{value}</div>
        <div className="text-[11px] text-inkSoft">{label}</div>
      </div>
    </div>
  );
}
