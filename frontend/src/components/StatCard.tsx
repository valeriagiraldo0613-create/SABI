import { ReactNode } from 'react'

interface Props {
  label: string
  value: string | number
  icon?: ReactNode
  color?: 'teal' | 'gold' | 'blue' | 'purple'
  note?: string
}

const colorMap = {
  teal:   'text-teal border-teal/30 bg-teal/10',
  gold:   'text-gold border-gold/30 bg-gold/10',
  blue:   'text-blue-400 border-blue-400/30 bg-blue-400/10',
  purple: 'text-purple-400 border-purple-400/30 bg-purple-400/10',
}

export default function StatCard({ label, value, icon, color = 'teal', note }: Props) {
  return (
    <div className="card">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-gray-400 text-xs font-medium uppercase tracking-wide">{label}</p>
          <p className={`text-3xl font-bold mt-1 ${colorMap[color].split(' ')[0]}`}>{value}</p>
          {note && <p className="text-gray-500 text-xs mt-1">{note}</p>}
        </div>
        {icon && (
          <div className={`p-2.5 rounded-lg border ${colorMap[color]}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  )
}
