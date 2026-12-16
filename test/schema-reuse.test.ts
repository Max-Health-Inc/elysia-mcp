// SPDX-FileCopyrightText: Max Health Inc.
// SPDX-License-Identifier: Apache-2.0

import { heapStats } from 'bun:jsc'
import { describe, expect, it } from 'bun:test'
import { Elysia, t } from 'elysia'
import { toMcpServer } from '../src/server'
import { typeboxToOutputSchema, typeboxToSchema } from '../src/typebox-schema'

const role = () => t.Object({ id: t.String(), name: t.String({ minLength: 1 }) })

describe('compiled schemas', () => {
  it('are reused for equal schemas, and kept apart for different ones', () => {
    expect(typeboxToSchema(role())).toBe(typeboxToSchema(role())!)
    expect(typeboxToOutputSchema(t.Array(role()))).toBe(typeboxToOutputSchema(t.Array(role()))!)
    expect(typeboxToSchema(role())).not.toBe(typeboxToSchema(t.Object({ id: t.String() }))!)
  })

  it('do not pile up when a stateless endpoint builds a server per request', () => {
    const app = new Elysia()
    for (let i = 0; i < 10; i++) {
      app.put(`/admin/roles${i}/:id`, () => ({ id: '1', name: 'x' }), { params: t.Object({ id: t.String() }), body: role(), response: role() })
    }
    const objectsAfter = (requests: number) => {
      for (let i = 0; i < requests; i++) toMcpServer(app)
      Bun.gc(true)
      return heapStats().objectCount
    }
    const warm = objectsAfter(5)
    expect(objectsAfter(50) - warm).toBeLessThan(5_000)
  })
})
