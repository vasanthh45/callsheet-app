export function to24Hour(hour, minute, period) {
  if (!/^(0[1-9]|1[0-2])$/.test(hour) || !/^[0-5]\d$/.test(minute)) return ""
  if (period !== "AM" && period !== "PM") return ""
  const hours = Number(hour) % 12 + (period === "PM" ? 12 : 0)
  return String(hours).padStart(2, "0") + ":" + minute
}

export function timeParts(time) {
  if (!time) return ["", "", ""]
  const [hour, minute] = time.split(":")
  return [String(Number(hour) % 12 || 12).padStart(2, "0"), minute, Number(hour) < 12 ? "AM" : "PM"]
}

export function formatTime(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return ""
  const [hour, minutes] = value.split(":")
  return `${Number(hour) % 12 || 12}:${minutes} ${Number(hour) < 12 ? "AM" : "PM"}`
}

export function sortedEntries(entries, timeField) {
  // Fixed-width 24-hour times sort chronologically as strings.
  return [...entries].sort((a, b) => a[timeField].localeCompare(b[timeField]))
}

export function storeEntry(entries, entry) {
  const index = entries.findIndex(item => item.id === entry.id)
  if (index === -1) entries.push(entry)
  else entries[index] = entry
}

export function removeEntry(entries, id) {
  return entries.filter(entry => entry.id !== id)
}

export function emptyDraft() {
  return { date: "", location: "", generalCallTime: "", scenes: [], cast: [] }
}

function validDate(value) {
  if (value === "") return true
  if (typeof value !== "string" || !/^\d{4,}-\d\d-\d\d$/.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return year > 0 && date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

function validEntries(entries, textFields, timeField) {
  if (!Array.isArray(entries)) return false
  const ids = new Set()
  for (const item of entries) {
    if (!item || !textFields.every(key => typeof item[key] === "string" && item[key].trim())) return false
    if (typeof item[timeField] !== "string" || !formatTime(item[timeField])) return false
    if (textFields.includes("id")) {
      if (ids.has(item.id)) return false
      ids.add(item.id)
    }
  }
  return true
}

export function validRecord(record) {
  const sheet = record?.draft
  if (record?.version !== 1 || !sheet || !validDate(sheet.date) || typeof sheet.location !== "string") return false
  const parts = record.generalCallParts
  if (!Array.isArray(parts) || parts.length !== 3 || !parts.every(value => typeof value === "string")) return false
  const [hour, minute, period] = parts
  if (hour && !/^(0[1-9]|1[0-2])$/.test(hour)) return false
  if (minute && !/^[0-5]\d$/.test(minute)) return false
  if (period && period !== "AM" && period !== "PM") return false
  return sheet.generalCallTime === to24Hour(...parts)
    && validEntries(sheet.scenes, ["id","number","description"], "time")
    && validEntries(sheet.cast, ["id","name","character"], "callTime")
}

export function sampleDraft() {
  return {
    date: "2026-12-15", location: "Fort Kochi, Kerala", generalCallTime: "06:00",
    scenes: [
      { number: "12", description: "Opening street sequence", time: "07:30" },
      { number: "18", description: "Conversation at the café", time: "10:00" },
      { number: "24", description: "Family reunion sequence", time: "14:30" }
    ].map(scene => ({ ...scene, id: crypto.randomUUID() })),
    cast: [
      { name: "Vasanth P", character: "Adithyan", callTime: "06:00" },
      { name: "Meera", character: "Devika", callTime: "08:00" },
      { name: "Suresh", character: "Madhavan", callTime: "12:30" }
    ].map(actor => ({ ...actor, id: crypto.randomUUID() }))
  }
}

export function completeDetails(sheet) {
  return Boolean(sheet?.date && validDate(sheet.date) && typeof sheet.location === "string"
    && sheet.location.trim() && typeof sheet.generalCallTime === "string" && formatTime(sheet.generalCallTime))
}

// A product limit on the entire encoded URL, including the deployment address.
const linkLimit = 16000
const tooLong = "This link is too long. Use Print / Save as PDF to share the whole sheet."

function validateSnapshot(sheet) {
  if (!completeDetails(sheet)) throw new Error("Enter a valid shoot date, location and general call time.")
  if (!validEntries(sheet.scenes, ["number", "description"], "time")
    || !validEntries(sheet.cast, ["name", "character"], "callTime")) {
    throw new Error("The shared schedule contains an invalid entry.")
  }
}

export function createShareLink(sheet, address) {
  validateSnapshot(sheet)
  const snapshot = {
    date: sheet.date, location: sheet.location, generalCallTime: sheet.generalCallTime,
    scenes: sheet.scenes.map(({ number, description, time }) => ({ number, description, time })),
    cast: sheet.cast.map(({ name, character, callTime }) => ({ name, character, callTime }))
  }
  const url = new URL(address)
  url.search = ""
  url.hash = "sheet=v1." + encodeURIComponent(JSON.stringify(snapshot))
  if (url.href.length > linkLimit) throw new Error(tooLong)
  return url.href
}

export function readShareLink(address) {
  if (address.length > linkLimit) throw new Error(tooLong)
  const hash = new URL(address).hash
  if (!hash.startsWith("#sheet=v1.")) throw new Error("This call sheet link uses an unrecognized format.")
  let sheet
  try {
    sheet = JSON.parse(decodeURIComponent(hash.slice("#sheet=v1.".length)))
  } catch {
    throw new Error("This call sheet link is damaged or incomplete.")
  }
  validateSnapshot(sheet)
  return sheet
}
