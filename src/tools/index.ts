/**
 * Tools module for Meticulous MCP Server
 *
 * Import this module to register all tools with the registry
 */

// Import tool definitions (registers them with the registry)
import "./machine.js"
import "./profiles.js"
import "./brewing.js"
import "./history.js"

// Re-export registry functions
export {
	defineTool,
	getRegisteredToolNames,
	getToolRegistry,
	registerMCPTools,
	type ToolContext,
} from "./registry.js"
