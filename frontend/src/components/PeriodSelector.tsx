interface Props {
  year: number; trimestre: number
  onYearChange: (y: number) => void
  onTrimestreChange: (t: number) => void
}

const TRIMESTRES = [
  { value: 1, label: 'Q1 — Ene/Mar' },
  { value: 2, label: 'Q2 — Abr/Jun' },
  { value: 3, label: 'Q3 — Jul/Sep' },
  { value: 4, label: 'Q4 — Oct/Dic' },
]

export default function PeriodSelector({ year, trimestre, onYearChange, onTrimestreChange }: Props) {
  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - i)
  return (
    <div className="flex items-center gap-3">
      <select
        value={year}
        onChange={e => onYearChange(Number(e.target.value))}
        className="input-field w-28 py-2"
      >
        {years.map(y => <option key={y} value={y}>{y}</option>)}
      </select>
      <select
        value={trimestre}
        onChange={e => onTrimestreChange(Number(e.target.value))}
        className="input-field w-40 py-2"
      >
        {TRIMESTRES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
      </select>
    </div>
  )
}
