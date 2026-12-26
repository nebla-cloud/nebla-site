// Turns Nebla's OpenAPI document into the data the API reference pages show.
import { API_RESOURCES } from './routes.mjs'

const MAX_DEPTH = 3
const PANEL = 'https://panel.example.com'

// Realistic values for example bodies, by field name.
const SAMPLES = {
  name: 'web1', server_type: 'small-2', image: 'debian-13', location: 'home', server: 'web1', network: 'backend', size: 50,
  public_key: 'ssh-ed25519 AAAAC3Nza... laptop', backup: 42, type: 'ipv4', ip: '10.0.0.5'
}

// Whole bodies for calls where the required fields alone say too little, by operation ID.
const EXAMPLES = {
  postSshKeys: { name: 'laptop', public_key: SAMPLES.public_key },
  putSshKey: { name: 'desktop' },
  postServers: { name: 'web1', server_type: 'small-2', image: 'debian-13', location: 'home', ssh_keys: ['laptop'] },
  putServer: { labels: { env: 'prod' }, protection: { delete: true } },
  enterServerRescue: { ssh_keys: [7], force_stop: false },
  exitServerRescue: { start: true, force_stop: false },
  rebuildServer: { image: 'debian-13' },
  postVolumes: { name: 'data', size: 50, location: 'home' },
  putVolume: { name: 'archive' },
  resizeVolume: { size: 100 },
  postSnapshots: { server: 'web1', name: 'before-upgrade' },
  putSnapshot: { name: 'known-good', protection: { delete: true } },
  postFirewalls: { name: 'web', rules: [{ direction: 'in', protocol: 'tcp', port: '443', source_ips: ['0.0.0.0/0', '::/0'] }] },
  putFirewall: { name: 'frontend' },
  setFirewallRules: { rules: [{ direction: 'in', protocol: 'tcp', port: '22', source_ips: ['203.0.113.0/24'] }] },
  applyFirewallToResources: { apply_to: [{ type: 'server', server: { id: 42 } }] },
  removeFirewallFromResources: { remove_from: [{ type: 'server', server: { id: 42 } }] },
  postNetworks: { name: 'backend', location: 'home', ip_range: '10.0.0.0/16' },
  putNetwork: { name: 'internal' },
  attachServerToNetwork: { network: 'backend', ip: '10.0.0.5' },
  postAlerts: { name: 'High CPU', metric: 'server_cpu', limit: 90, for_minutes: 10, scope: 'all', remind: 'never', recipients: [1], enabled: true },
  putAlert: { name: 'Disk almost full', metric: 'server_disk_full', limit: 85, for_minutes: 0, scope: 'label', selector: 'env=prod', remind: 'daily', recipients: [1], enabled: true },
  postPrimaryIps: { type: 'ipv4', location: 'home', name: 'web-ip', auto_delete: false },
  putPrimaryIp: { auto_delete: false },
  postFloatingIps: { type: 'ipv4', location: 'home', name: 'web-vip' },
  putFloatingIp: { name: 'www' }
}

// Follows $ref and merges allOf. What is written next to them wins, such as a description.
export function resolveSchema(spec, schema) {
  if (!schema) return schema
  if (schema.$ref) {
    const { $ref, ...own } = schema
    const target = $ref.slice(2).split('/').reduce((o, k) => o?.[k], spec)
    if (!target) throw new Error(`the spec has no ${$ref}`)
    return { ...resolveSchema(spec, target), ...own }
  }
  if (schema.allOf) {
    const { allOf, ...own } = schema
    const parts = [...allOf.map(s => resolveSchema(spec, s)), own]
    return {
      ...Object.assign({}, ...parts),
      ...(parts.some(p => p.properties) && { type: 'object', properties: Object.assign({}, ...parts.map(p => p.properties)) }),
      required: parts.flatMap(p => p.required ?? [])
    }
  }
  return schema
}

function typeName(spec, schema) {
  const s = resolveSchema(spec, schema)
  const options = s.oneOf ?? s.anyOf
  if (options) return [...new Set(options.map(o => typeName(spec, o)))].join(' or ')
  if (s.type === 'array') return `list of ${typeName(spec, s.items ?? {})}`
  if (s.additionalProperties && !s.properties) return s.additionalProperties === true ? 'map' : `map of ${typeName(spec, s.additionalProperties)}`
  return s.type ?? (s.properties ? 'object' : 'any value')
}

const sentence = text => /[.!?]$/.test(text) ? text : `${text}.`

function notes(spec, s) {
  const item = s.type === 'array' ? resolveSchema(spec, s.items ?? {}) : {}
  const range = s.minimum !== undefined && s.maximum !== undefined
    ? `From ${s.minimum} to ${s.maximum}`
    : s.minimum !== undefined ? `At least ${s.minimum}` : s.maximum !== undefined ? `At most ${s.maximum}` : ''
  const parts = [
    s.description,
    (s.enum ?? item.enum) && `One of: ${(s.enum ?? item.enum).filter(v => v !== null).map(v => v === '' ? 'empty' : v).join(', ')}`,
    range,
    s.default !== undefined && `Default: ${JSON.stringify(s.default)}`
  ].filter(Boolean)
  return parts.map((p, i) => i < parts.length - 1 ? sentence(p) : p).join(' ')
}

function fields(spec, schema, depth = 1) {
  let s = resolveSchema(spec, schema)
  while (s?.type === 'array') s = resolveSchema(spec, s.items)
  if (!s?.properties) return []
  return Object.entries(s.properties).map(([name, raw]) => {
    const f = resolveSchema(spec, raw)
    return {
      name,
      type: typeName(spec, f),
      required: s.required?.includes(name) ?? false,
      nullable: f.nullable ?? false,
      notes: notes(spec, f),
      children: depth < MAX_DEPTH ? fields(spec, f, depth + 1) : []
    }
  })
}

function sample(spec, schema, name) {
  const s = resolveSchema(spec, schema)
  if (s.enum) return s.enum.includes(SAMPLES[name]) ? SAMPLES[name] : s.enum[0]
  if (s.type === 'object') return Object.fromEntries((s.required ?? []).map(k => [k, sample(spec, s.properties[k], k)]))
  if (s.type === 'array') return [sample(spec, s.items, name)]
  const value = SAMPLES[name]
  if (s.type === 'integer') return Number.isInteger(value) ? value : s.minimum ?? 1
  if (s.type === 'boolean') return s.default ?? false
  return typeof value === 'string' ? value : 'example'
}

function curl(method, path, example, raw, headers) {
  const url = PANEL + path.replace(/\{(\w+)\}/g, '42')
  const lines = [
    method === 'GET' ? `curl ${url}` : `curl -X ${method} ${url}`,
    '-H "Authorization: Bearer $NEBLA_TOKEN"',
    ...headers.map(h => `-H "${h.name}: 0"`)
  ]
  if (raw) lines.push('-H "Content-Type: application/octet-stream"', '--data-binary @chunk.bin')
  else if (example) lines.push('-H "Content-Type: application/json"', `-d '${JSON.stringify(example, null, 2)}'`)
  return lines.join(' \\\n  ')
}

function operation(spec, path, method, shared, op) {
  const params = [...shared, ...(op.parameters ?? [])].map(p => resolveSchema(spec, p)).map((p) => {
    const s = resolveSchema(spec, p.schema)
    return { name: p.name, in: p.in, type: typeName(spec, s), required: p.required ?? false, nullable: false, notes: notes(spec, { ...s, description: p.description ?? s.description }), children: [] }
  })
  const content = resolveSchema(spec, op.requestBody)?.content ?? {}
  const schema = content['application/json']?.schema
  const raw = 'application/octet-stream' in content
  const example = schema && (EXAMPLES[op.operationId] ?? sample(spec, schema))
  const successes = Object.entries(op.responses).filter(([status]) => /^2/.test(status)).map(([status, r]) => {
    const res = resolveSchema(spec, r)
    return { status, description: res.description ?? '', fields: fields(spec, res.content?.['application/json']?.schema) }
  })
  return {
    id: op.operationId,
    anchor: op.operationId.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase(),
    method: method.toUpperCase(),
    path: `/v1${path}`,
    summary: op.summary ?? '',
    description: op.description ?? '',
    params,
    body: fields(spec, schema),
    raw,
    example,
    successes,
    curl: curl(method.toUpperCase(), `/v1${path}`, example, raw, params.filter(p => p.in === 'header' && p.required))
  }
}

// Every call marked x-nebla-scope: project, by resource slug in sidebar order.
export function buildApi(spec) {
  const api = Object.fromEntries(API_RESOURCES.map(r => [r.slug, []]))
  for (const [path, { parameters = [], ...methods }] of Object.entries(spec.paths)) {
    for (const [method, op] of Object.entries(methods)) {
      if (op['x-nebla-scope'] !== 'project') continue
      const resource = API_RESOURCES.find(r => r.segment === path.split('/')[1])
      if (!resource) throw new Error(`no API page for ${path}: add it to API_RESOURCES in scripts/routes.mjs`)
      api[resource.slug].push(operation(spec, path, method, parameters, op))
    }
  }
  return api
}
