import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { buildApi, resolveSchema } from '../scripts/api-model.mjs'
import { API_RESOURCES, DOCS } from '../scripts/routes.mjs'

const spec = parse(readFileSync(new URL('../app/data/nebla/openapi.yaml', import.meta.url), 'utf8'))
const api = buildApi(spec)
const ops = Object.values(api).flat()
const op = id => ops.find(o => o.id === id)
const field = (fields, name) => fields.find(f => f.name === name)
const flat = fields => fields.flatMap(f => [f, ...flat(f.children)])

// A one-call spec whose body has the given properties.
const bodyFields = (properties, schemas = {}) => buildApi({
  paths: { '/volumes': { post: { 'operationId': 'postX', 'x-nebla-scope': 'project', 'summary': 'X', 'requestBody': { content: { 'application/json': { schema: { type: 'object', properties } } } }, 'responses': { 204: { description: 'Done' } } } } },
  components: { schemas }
}).volumes[0].body

test('covers every call a project token can make, once each', () => {
  const want = Object.values(spec.paths).flatMap(p => Object.values(p)).filter(o => o['x-nebla-scope'] === 'project').map(o => o.operationId)
  assert.deepEqual(Object.keys(api), API_RESOURCES.map(r => r.slug))
  assert.deepEqual(ops.map(o => o.id).sort(), want.sort())
  assert.equal(new Set(ops.map(o => o.anchor)).size, ops.length)
})

test('fails on a call no resource page covers', () => {
  assert.throws(() => buildApi({ paths: { '/disks': { get: { 'operationId': 'getDisks', 'x-nebla-scope': 'project', 'responses': {} } } } }), /no API page for \/disks/)
})

test('each resource links to a guide that exists', () => {
  for (const r of API_RESOURCES) assert.ok(DOCS.includes(r.guide), `${r.slug}: ${r.guide}`)
})

test('describes creating a volume', () => {
  const o = op('postVolumes')
  assert.equal(o.method, 'POST')
  assert.equal(o.path, '/v1/volumes')
  assert.equal(o.anchor, 'post-volumes')
  assert.equal(o.successes[0].status, '201')
  assert.equal(field(o.body, 'name').required, true)
  assert.equal(field(o.body, 'location').required, false)
  const size = field(field(o.successes[0].fields, 'volume').children, 'size')
  assert.equal(size.type, 'integer')
  assert.equal(size.notes, 'Requested size in GB')
})

test('lists path, query and header parameters', () => {
  assert.deepEqual(op('getServers').params.map(p => p.name).slice(0, 2), ['page', 'per_page'])
  assert.equal(op('getServers').params[0].in, 'query')
  const id = op('putVolume').params[0]
  assert.deepEqual([id.name, id.in, id.required], ['id', 'path', true])
  assert.equal(op('putSnapshotUpload').params.find(p => p.in === 'header').name, 'Upload-Offset')
})

test('every field has a readable type', () => {
  for (const o of ops) {
    for (const f of [...o.params, ...flat(o.body), ...o.successes.flatMap(s => flat(s.fields))]) {
      assert.match(f.type, /^[a-z]/, `${o.id} ${f.name}`)
      assert.doesNotMatch(`${f.type} ${f.notes}`, /undefined|\[object|null,/, `${o.id} ${f.name}`)
    }
  }
})

test('names unions, enums, lists, maps and nullable values', () => {
  const f = bodyFields({
    u: { oneOf: [{ type: 'string' }, { type: 'integer' }] },
    e: { type: 'string', enum: ['in', 'out'] },
    l: { type: 'array', items: { type: 'string' } },
    o: { type: 'array', items: { type: 'object', properties: { a: { type: 'boolean' } } } },
    m: { type: 'object', additionalProperties: { type: 'string' } },
    n: { type: 'integer', nullable: true, default: 5, minimum: 1, maximum: 9 }
  })
  const get = n => field(f, n)
  assert.equal(get('u').type, 'string or integer')
  assert.equal(get('e').type, 'string')
  assert.equal(get('e').notes, 'One of: in, out')
  assert.equal(get('l').type, 'list of string')
  assert.equal(get('o').type, 'list of object')
  assert.equal(get('o').children[0].name, 'a')
  assert.equal(get('m').type, 'map of string')
  assert.equal(get('n').nullable, true)
  assert.equal(get('n').notes, 'From 1 to 9. Default: 5')
})

test('merges allOf and keeps the outer description', () => {
  const [f] = bodyFields({ a: { allOf: [{ $ref: '#/components/schemas/Base' }], description: 'Mine' } }, { Base: { type: 'object', description: 'Base', required: ['x'], properties: { x: { type: 'string' } } } })
  assert.equal(f.type, 'object')
  assert.equal(f.notes, 'Mine')
  assert.equal(f.children[0].required, true)
})

test('stops at a schema that contains itself', () => {
  const [f] = bodyFields({ node: { $ref: '#/components/schemas/Node' } }, { Node: { type: 'object', properties: { child: { $ref: '#/components/schemas/Node' } } } })
  assert.ok(flat([f]).length < 6)
})

// Checks a value against the parts of JSON Schema the spec uses.
function problems(schema, value, at = 'body') {
  const s = resolveSchema(spec, schema)
  if (s.oneOf) return s.oneOf.some(o => !problems(o, value, at).length) ? [] : [`${at}: matches no option`]
  if (s.enum && !s.enum.includes(value)) return [`${at}: ${value} is not in the enum`]
  if (s.type === 'object') {
    if (typeof value !== 'object' || Array.isArray(value)) return [`${at}: not an object`]
    const props = s.properties ?? {}
    return [
      ...(s.required ?? []).filter(k => !(k in value)).map(k => `${at}: missing ${k}`),
      ...Object.entries(value).flatMap(([k, v]) => props[k] ? problems(props[k], v, `${at}.${k}`) : s.additionalProperties ? problems(s.additionalProperties, v, `${at}.${k}`) : [`${at}: unknown ${k}`])
    ]
  }
  if (s.type === 'array') return Array.isArray(value) ? value.flatMap((v, i) => problems(s.items, v, `${at}[${i}]`)) : [`${at}: not a list`]
  if (s.type === 'integer' && !Number.isInteger(value)) return [`${at}: not an integer`]
  if (['string', 'boolean'].includes(s.type) && typeof value !== s.type) return [`${at}: not a ${s.type}`]
  if (s.pattern && !new RegExp(s.pattern).test(value)) return [`${at}: does not match ${s.pattern}`]
  return []
}

test('every example body is valid', () => {
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const o of Object.values(methods)) {
      const schema = resolveSchema(spec, o.requestBody)?.content?.['application/json']?.schema
      if (o['x-nebla-scope'] !== 'project' || !schema) continue
      assert.deepEqual(problems(schema, op(o.operationId).example), [], `${o.operationId} ${path}`)
    }
  }
})

test('examples are commands you can paste', () => {
  const c = op('postVolumes').curl
  assert.match(c, /^curl -X POST https:\/\/panel\.example\.com\/v1\/volumes \\\n/)
  assert.match(c, /Authorization: Bearer \$NEBLA_TOKEN/)
  assert.match(c, /"size": 50/)
  assert.match(op('putSnapshotUpload').curl, /--data-binary @chunk\.bin/)
  for (const o of ops) assert.doesNotMatch(o.curl, /[{]id[}]|undefined/, o.id)
})
