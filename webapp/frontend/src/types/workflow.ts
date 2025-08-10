export interface WorkflowField {
  name: string
  key: string
  type: 'text' | 'number' | 'select' | 'file' | 'image' | 'mask' | 'textarea'
  label: string
  required?: boolean
  default?: any
  options?: string[] | Array<{ value: string; label: string }>
  description?: string
  accept?: string[]
  multiple?: boolean
  placeholder?: string
  min?: number
  max?: number
  step?: number
  depends_on?: string
  node_id?: string
  field_name?: string
}

export interface Workflow {
  id: string
  name: string
  description?: string
  fields: WorkflowField[]
  category?: string
  tags?: string[]
  created_at?: string
  updated_at?: string
  workflow_id?: string
  api_key?: string
  base_url?: string
  output_node_id?: string
  output_field_name?: string
}