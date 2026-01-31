#!/usr/bin/env node
/**
 * Meticulous MCP Server
 * A stdio-based MCP server for controlling Meticulous espresso machines directly via HTTP
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js"
import { registerMCPTools, type ToolContext } from "./tools/index.js"

// Machine URL from environment or default to local network hostname
const machineUrl = process.env.METICULOUS_URL || "http://meticulousimaginativeflavorprofile.local"

// Create MCP server
const server = new McpServer({
	name: "meticulous",
	version: "1.0.0",
})

// Direct HTTP implementation of sendToDevice
const ctx: ToolContext = {
	deviceId: "local",
	userId: "local",
	sendToDevice: async <T>(path: string, method: string, body?: unknown): Promise<T> => {
		const res = await fetch(`${machineUrl}${path}`, {
			method,
			headers: { "Content-Type": "application/json" },
			body: body ? JSON.stringify(body) : undefined,
		})
		if (!res.ok) {
			const errorText = await res.text().catch(() => res.statusText)
			throw new Error(`HTTP ${res.status}: ${errorText}`)
		}
		return res.json() as Promise<T>
	},
}

// Register all tools with the MCP server
registerMCPTools(server, () => ctx)

// Connect via stdio transport
const transport = new StdioServerTransport()
await server.connect(transport)
