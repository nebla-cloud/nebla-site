export interface ApiField {
  name: string
  type: string
  required: boolean
  nullable: boolean
  notes: string
  children: ApiField[]
  in?: string
}

export interface ApiOp {
  id: string
  anchor: string
  method: string
  path: string
  summary: string
  description: string
  params: ApiField[]
  body: ApiField[]
  raw: boolean
  example?: unknown
  successes: { status: string, description: string, fields: ApiField[] }[]
  curl: string
}

export function buildApi(spec: unknown): Record<string, ApiOp[]>
export function resolveSchema(spec: unknown, schema: unknown): unknown
