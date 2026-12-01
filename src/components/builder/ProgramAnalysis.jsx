import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import Card from '../ui/Card'
import SectionHeader from '../ui/SectionHeader'

export default function ProgramAnalysis({ issues }) {
  return (
    <section>
      <SectionHeader title="Program Analysis" subtitle="Автоматическая проверка баланса" />
      {issues.length === 0 ? (
        <Card className="analysis-empty">
          <CheckCircle2 size={22} />
          <div><h3>Программа сбалансирована</h3><p>Критичных замечаний не найдено.</p></div>
        </Card>
      ) : (
        <div className="analysis-list">
          {issues.map((issue, index) => (
            <Card key={`${issue.type}-${issue.muscle}-${index}`} className={`analysis-item analysis-item--${issue.level}`}>
              <span className="analysis-item__icon">{issue.level === 'error' ? <AlertTriangle size={17} /> : <Info size={17} />}</span>
              <div>
                <h3>{issue.message}</h3>
                <p>{issue.recommendation}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </section>
  )
}
