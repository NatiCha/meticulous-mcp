/**
 * Tool registry for unified tool definitions
 * Tools are defined once and registered with MCP Server
 *
 * Note: This is a simplified version without AI SDK support.
 * The hub version keeps getAISDKTools in a separate file.
 */

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { z } from "zod"

/**
 * Tool context passed to all tool executions
 * Contains user info and a function to send requests to their device
 */
export type ToolContext = {
	deviceId: string
	userId: string
	sendToDevice: <T>(
		path: string,
		method: "GET" | "POST" | "PUT" | "DELETE",
		body?: unknown,
	) => Promise<T>
}

type ToolConfig<TInput extends z.ZodType, TOutput> = {
	description: string
	parameters: TInput
	execute: (params: z.infer<TInput>, ctx: ToolContext) => Promise<TOutput>
}

type RegisteredTool = {
	name: string
	description: string
	parameters: z.ZodType
	execute: (params: unknown, ctx: ToolContext) => Promise<unknown>
}

const toolRegistry = new Map<string, RegisteredTool>()

/**
 * Define and register a tool
 */
export function defineTool<TInput extends z.ZodType, TOutput>(
	name: string,
	config: ToolConfig<TInput, TOutput>,
): void {
	toolRegistry.set(name, {
		name,
		description: config.description,
		parameters: config.parameters,
		execute: config.execute as (params: unknown, ctx: ToolContext) => Promise<unknown>,
	})
}

/**
 * Register all tools with an MCP Server
 */
export function registerMCPTools(server: McpServer, getContext: () => ToolContext): void {
	for (const [name, registeredTool] of toolRegistry) {
		// Use registerTool API with Zod schema directly - MCP SDK handles conversion
		server.registerTool(
			name,
			{
				description: registeredTool.description,
				inputSchema: registeredTool.parameters,
			},
			async (params: unknown) => {
				try {
					const ctx = getContext()
					const result = await registeredTool.execute(params, ctx)
					return {
						content: [
							{
								type: "text" as const,
								text: JSON.stringify(result, null, 2),
							},
						],
					}
				} catch (error) {
					const message = error instanceof Error ? error.message : String(error)
					return {
						content: [
							{
								type: "text" as const,
								text: JSON.stringify({ error: message }, null, 2),
							},
						],
						isError: true,
					}
				}
			},
		)
	}
}

/**
 * Get list of registered tool names
 */
export function getRegisteredToolNames(): string[] {
	return Array.from(toolRegistry.keys())
}

/**
 * Get the tool registry (for external AI SDK integration)
 */
export function getToolRegistry(): Map<string, RegisteredTool> {
	return toolRegistry
}
