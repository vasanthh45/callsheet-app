import test from "node:test"
import assert from "node:assert/strict"
import { createShareLink, readShareLink, sampleDraft, sortedEntries } from "../js/logic.js"

const address = "https://example.test/production/index.html"
const encode = sheet => address + "#sheet=v1." + encodeURIComponent(JSON.stringify(sheet))

test("snapshots preserve the schedule, Unicode and special characters at the current path", () => {
  const draft = sampleDraft()
  draft.location = "കൊച്ചി & café #3 / 100% <studio>"
  const link = createShareLink(draft, address + "?private=abc#preview")
  assert.ok(link.startsWith(address + "#sheet=v1."))
  const stripId = ({ id, ...fields }) => fields
  assert.deepEqual(readShareLink(link), {
    ...draft, scenes: draft.scenes.map(stripId), cast: draft.cast.map(stripId)
  })
})

test("both schedules can be empty", () => {
  const sheet = { ...sampleDraft(), scenes: [], cast: [] }
  assert.deepEqual(readShareLink(createShareLink(sheet, address)), sheet)
})

test("malformed and unsupported fragments are rejected", () => {
  for (const hash of ["#preview", "#sheet=", "#sheet=v1.%GG", "#sheet=v1.%7B", "#sheet=v2.null"]) {
    assert.throws(() => readShareLink(address + hash))
  }
})

test("sharing requires complete, valid shoot details in both directions", () => {
  for (const change of [{date:""}, {date:"2026-02-30"}, {location:"  "}, {generalCallTime:""}, {generalCallTime:"24:01"}]) {
    const sheet = { ...sampleDraft(), ...change }
    assert.throws(() => createShareLink(sheet, address))
    assert.throws(() => readShareLink(encode(sheet)))
  }
})

test("invalid scene and cast data is rejected before display", () => {
  for (const change of [{scenes:null}, {scenes:[{number:"1", description:"x", time:"99:00"}]}, {cast:[{name:"", character:"Actor", callTime:"00:00"}]}]) {
    assert.throws(() => readShareLink(encode({ ...sampleDraft(), ...change })))
  }
})

test("oversized links fail without truncation", () => {
  const sheet = { ...sampleDraft(), location: "é".repeat(4000) }
  assert.throws(() => createShareLink(sheet, address), /too long/)
  assert.throws(() => readShareLink(encode(sheet)), /too long/)
})

test("decoded scenes and cast can be displayed in chronological order", () => {
  const sheet = sampleDraft()
  sheet.scenes.reverse()
  sheet.cast.reverse()
  const snapshot = readShareLink(createShareLink(sheet, address))
  assert.deepEqual(sortedEntries(snapshot.scenes, "time").map(item => item.time), ["07:30","10:00","14:30"])
  assert.deepEqual(sortedEntries(snapshot.cast, "callTime").map(item => item.callTime), ["06:00","08:00","12:30"])
})
