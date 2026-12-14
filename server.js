// Local development only. Production hosts serve the four assets directly.
import { createServer } from "node:http"
import { readFile } from "node:fs/promises"

const assets = new Map([
  ["/", ["index.html", "text/html"]],
  ["/index.html", ["index.html", "text/html"]],
  ["/styles.css", ["styles.css", "text/css"]],
  ["/js/app.js", ["js/app.js", "text/javascript"]],
  ["/js/logic.js", ["js/logic.js", "text/javascript"]]
])

const server = createServer(async (request, response) => {
  const asset = assets.get(request.url.split("?")[0])
  if (!asset) return response.writeHead(404).end()
  if (!["GET", "HEAD"].includes(request.method)) {
    return response.writeHead(405, { Allow: "GET, HEAD" }).end()
  }
  try {
    const body = await readFile(new URL(asset[0], import.meta.url))
    response.writeHead(200, { "Content-Type": asset[1] + "; charset=utf-8", "Cache-Control": "no-store" })
    response.end(request.method === "HEAD" ? undefined : body)
  } catch {
    response.writeHead(500).end("Could not load application asset.")
  }
})

server.on("error", error => {
  console.error("Could not start the local server.", error.message)
  process.exitCode = 1
})
server.listen(4173, "127.0.0.1", () => console.log("CallSheet is running at http://127.0.0.1:4173"))
