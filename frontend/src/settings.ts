import { FileSpreadsheet, FileText, MessageSquare, NotebookPen } from 'lucide-react'
import type { FinderRequest, InputType, Prefs, Tokens } from './types'

export const inputs = {
  excel: { name: 'Excel', subtitle: 'Tableurs et calculs', icon: FileSpreadsheet },
  pdf: { name: 'PDF', subtitle: 'Rapports et synthèses', icon: FileText },
  word: { name: 'Word', subtitle: 'Courriers et notes', icon: NotebookPen },
  prompt: { name: 'Simple Prompt', subtitle: 'Questions et requêtes', icon: MessageSquare },
}
export const organizations = {
  municipality: 'Municipalité', ministry: 'Ministère', agency: 'Agence publique', university: 'Université publique',
  hospital: 'Administration hospitalière', employee: 'Agent public',
}
export const complexity = { simple: 'Simple', standard: 'Standard', complex: 'Complexe' }
export const tokenLabels: Record<Tokens, string> = { 300: 'Court', 1000: 'Moyen', 1500: 'Long', 2000: 'Très long' }
export const tokenOptions = [300, 1000, 1500, 2000] as const
export const initial: FinderRequest = { organization: 'municipality', input_type: 'excel', task: 'data_analysis',
  complexity: 'standard', min_quality: 50, max_latency: 10, min_throughput: 25, output_tokens: null,
  energy_priority: 1, carbon_priority: 1, water_priority: 1, employees: 50, daily_requests: 10, working_days: 220,
  quality_weight: .4, performance_weight: .2, sustainability_weight: .4 }
export const initialPrefs: Prefs = { language: 'any', level: 'any', budget: 'any', certificate: false }
export const examples: { label: string; fields: Partial<FinderRequest> & { input_type: InputType; task: string } }[] = [
  { label: 'Analyse municipale', fields: { organization: 'municipality', input_type: 'excel', task: 'data_analysis' } },
  { label: 'Synthèse d’agence', fields: { organization: 'agency', input_type: 'pdf', task: 'summary', complexity: 'complex',
    min_quality: 45, max_latency: 15 } },
  { label: 'Courrier ministériel', fields: { organization: 'ministry', input_type: 'word', task: 'letter',
    min_quality: 55, max_latency: 20 } },
  { label: 'Question d’un agent', fields: { organization: 'employee', input_type: 'prompt', task: 'question',
    complexity: 'simple', min_quality: 45, max_latency: 5, min_throughput: 35 } },
]
