import test from "node:test"
import assert from "node:assert/strict"
import { emptyDraft, formatTime, sampleDraft, sortedEntries, timeParts, to24Hour, validRecord } from "../js/logic.js"

test("midnight, morning, noon and evening use the expected hours", () => {
  for (const [hour, period, expected] of [["12","AM","00:00"], ["06","AM","06:00"], ["12","PM","12:00"], ["06","PM","18:00"]]) {
    assert.equal(to24Hour(hour, "00", period), expected)
  }
})

test("every minute of the day survives a selector round trip", () => {
  for (let minute = 0; minute < 1440; minute++) {
    const time = [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, "0")).join(":")
    assert.equal(to24Hour(...timeParts(time)), time)
  }
})

test("incomplete or invalid times have no implied period or default", () => {
  for (const parts of [["","00","AM"],["12","","PM"],["06","00",""],["13","00","PM"],["01","60","AM"]]) {
    assert.equal(to24Hour(...parts), "")
  }
})

test("converted times sort chronologically and display in AM/PM", () => {
  const entries = ["PM","AM"].map(period => ({ time: to24Hour("12","30",period) }))
  assert.deepEqual(sortedEntries(entries, "time").map(entry => formatTime(entry.time)), ["12:30 AM","12:30 PM"])
})

function record(draft = sampleDraft()) {
  return { version: 1, draft, generalCallParts: timeParts(draft.generalCallTime) }
}

test("fictional sample round-trips with six distinct entry IDs", () => {
  const saved = record()
  assert.ok(validRecord(JSON.parse(JSON.stringify(saved))))
  const ids = [...saved.draft.scenes, ...saved.draft.cast].map(entry => entry.id)
  assert.equal(new Set(ids).size, 6)
})

test("partial call selections can be restored before a complete time exists", () => {
  const saved = record(emptyDraft())
  saved.generalCallParts = ["06", "59", ""]
  assert.ok(validRecord(saved))
  saved.draft.generalCallTime = "18:59"
  assert.equal(validRecord(saved), false)
})

test("invalid dates, collections, identifiers, times and versions are rejected", () => {
  for (const change of [
    saved => { saved.version = 2 },
    saved => { saved.draft.date = "2026-02-29" },
    saved => { saved.draft.cast = {} },
    saved => { saved.draft.scenes[1].id = saved.draft.scenes[0].id },
    saved => { saved.draft.cast[0].name = "  " },
    saved => { saved.draft.scenes[0].time = "24:00" },
    saved => { saved.generalCallParts[1] = "60" }
  ]) {
    const saved = record()
    change(saved)
    assert.equal(validRecord(saved), false)
  }
})
