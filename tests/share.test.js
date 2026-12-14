import test from "node:test"
import assert from "node:assert/strict"
import { createShareLink, readShareLink, sampleDraft, sortedEntries } from "../js/logic.js"

const address = "https://example.test/production/index.html"
const encode = sheet => address + "#sheet=v1." + encodeURIComponent(JSON.stringify(sheet))

test("snapshots preserve the schedule, Unicode and special characters at the current path", async () => {
  const draft = sampleDraft()
  draft.location = "சென்னை 🎬 കൊച്ചി & café #3 / 100% <studio>"
  const link = await createShareLink(draft, address + "?private=abc#preview")
  assert.ok(link.startsWith(address + "#sheet=v2."))
  const stripId = ({ id, ...fields }) => fields
  assert.deepEqual(await readShareLink(link), {
    ...draft, scenes: draft.scenes.map(stripId), cast: draft.cast.map(stripId)
  })
})

test("both schedules can be empty", async () => {
  const sheet = { ...sampleDraft(), scenes: [], cast: [] }
  assert.deepEqual(await readShareLink(await createShareLink(sheet, address)), sheet)
})

test("malformed and unsupported fragments are rejected", async () => {
  for (const hash of ["#preview", "#sheet=", "#sheet=v1.%GG", "#sheet=v1.%7B", "#sheet=v2.null", "#sheet=v3.abc"]) {
    await assert.rejects(readShareLink(address + hash))
  }
})

test("sharing requires complete, valid shoot details in both directions", async () => {
  for (const change of [{date:""}, {date:"2026-02-30"}, {location:"  "}, {generalCallTime:""}, {generalCallTime:"24:01"}]) {
    const sheet = { ...sampleDraft(), ...change }
    await assert.rejects(createShareLink(sheet, address))
    await assert.rejects(readShareLink(encode(sheet)))
  }
})

test("invalid scene and cast data is rejected before display", async () => {
  for (const change of [{scenes:null}, {scenes:[{number:"1", description:"x", time:"99:00"}]}, {cast:[{name:"", character:"Actor", callTime:"00:00"}]}]) {
    await assert.rejects(readShareLink(encode({ ...sampleDraft(), ...change })))
  }
})

test("oversized links fail without truncation", async () => {
  const sheet = { ...sampleDraft(), location: "é".repeat(40000) }
  await assert.rejects(createShareLink(sheet, address), /too long/)
  await assert.rejects(readShareLink(encode(sheet)), /too long/)
})

test("decoded scenes and cast can be displayed in chronological order", async () => {
  const sheet = sampleDraft()
  sheet.scenes.reverse()
  sheet.cast.reverse()
  const snapshot = await readShareLink(await createShareLink(sheet, address))
  assert.deepEqual(sortedEntries(snapshot.scenes, "time").map(item => item.time), ["07:30","10:00","14:30"])
  assert.deepEqual(sortedEntries(snapshot.cast, "callTime").map(item => item.callTime), ["06:00","08:00","12:30"])
})

test("the original example opens, but the WhatsApp prefix ending in Meera's time fails safely", async () => {
  const base = "https://callsheet-app-cyan.vercel.app/"
  const sheet = sampleDraft()
  for (const entry of [...sheet.scenes, ...sheet.cast]) delete entry.id
  const original = encode(sheet).replace(address, base)
  assert.equal(original.length, 880)
  assert.deepEqual(await readShareLink(original), sheet)
  const prefix = original.slice(0, 766)
  assert.ok(prefix.endsWith("2208%3A00"))
  await assert.rejects(readShareLink(prefix), /incomplete/)
  const link = await createShareLink(sheet, base)
  assert.match(new URL(link).hash, /^#sheet=v2\.[A-Za-z0-9_-]+$/)
  assert.ok(link.length < 500)
  assert.deepEqual(await readShareLink(link), sheet)
})

test("truncated or corrupted compressed data never displays a partial schedule", async () => {
  const link = await createShareLink(sampleDraft(), address)
  for (const cut of [1, 2, 20, 100]) {
    await assert.rejects(readShareLink(link.slice(0, -cut)), /incomplete/)
  }
  const changed = link.slice(0, -4) + (link.at(-4) === "A" ? "B" : "A") + link.slice(-3)
  await assert.rejects(readShareLink(changed), /damaged/)
})

test("larger sheets round-trip or offer a PDF before exceeding the sharing budget", async () => {
  const sheet = sampleDraft()
  sheet.scenes = Array.from({ length: 20 }, (_, index) => ({
    ...sheet.scenes[index % 3], number: String(index + 1)
  }))
  const link = await createShareLink(sheet, address)
  assert.ok(link.length <= 750)
  assert.equal((await readShareLink(link)).scenes.length, 20)
  sheet.location = Array.from({ length: 400 }, (_, index) => String(index)).join(" ")
  await assert.rejects(createShareLink(sheet, address), /Save as PDF/)
})
