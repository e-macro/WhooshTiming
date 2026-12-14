import { describe, expect, expectTypeOf, it } from "vitest"
import { ApiError, emptyOnNotFound } from "./openf1"
import type { Pit } from "../types/openf1"

const pit = { driver_number: 4, lap_number: 22, pit_duration: 22.4 } as Pit

describe('emptyOnNotFound', () => {
    it('passes data through untouched', async () => {
        await expect(emptyOnNotFound(Promise.resolve([pit]))).resolves.toEqual([pit])
    })
    it('turns a 404 into an empty list (2026 practice: no pit data)', async () => {
        const request = Promise.reject(new ApiError('OpenF1 pit: 404', 404))
        await expect(emptyOnNotFound(request)).resolves.toEqual([])
    })
    it('still rejects on a rate limit, so the query can retry', async () => {
        const error = new ApiError('OpenF1 pit: 429', 429)
        await expect(emptyOnNotFound(Promise.reject(error))).rejects.toBe(error)
    })
    it('still rejects on a server error', async () => {
        const error = new ApiError('OpenF1 pit: 500', 500)
        await expect(emptyOnNotFound(Promise.reject(error))).rejects.toBe(error)
    })
    it('still rejects on errors that are not API errors (network failure)', async () => {
        const error = new TypeError('fetch failed')
        await expect(emptyOnNotFound(Promise.reject(error))).rejects.toBe(error)
    })
    it('keeps the element type of the request', () => {
        const pits: Promise<Pit[]> = Promise.resolve([])
        expectTypeOf(emptyOnNotFound(pits)).toEqualTypeOf<Promise<Pit[]>>()
    })
})
