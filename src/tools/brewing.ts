/**
 * Brewing tools for Meticulous espresso machine
 * Controls brewing operations via the action API
 *
 * Note: All brewing actions use the /api/v1/action/{action} endpoint.
 * Real-time brew status comes from Socket.IO events, not REST API.
 */

import type { ActionResponse } from "@meticulous-home/espresso-api"
import { z } from "zod"
import { defineTool } from "./registry.js"

/**
 * Start brewing espresso
 */
defineTool("start_brew", {
	description:
		"Start brewing espresso using the currently loaded profile. Make sure the machine is ready and a profile is loaded before calling this.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const result = await ctx.sendToDevice<ActionResponse>("/api/v1/action/start", "GET")
		return result
	},
})

/**
 * Stop the current brew
 */
defineTool("stop_brew", {
	description:
		"Stop the current brewing operation immediately. Use this if something goes wrong or to manually end the extraction.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const result = await ctx.sendToDevice<ActionResponse>("/api/v1/action/stop", "GET")
		return result
	},
})

/**
 * Tare the scale
 */
defineTool("tare_scale", {
	description:
		"Zero/tare the built-in scale. Call this after placing your cup on the drip tray before starting a brew.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const result = await ctx.sendToDevice<ActionResponse>("/api/v1/action/tare", "GET")
		return result
	},
})

/**
 * Preheat the group head
 */
defineTool("preheat", {
	description:
		"Start preheating the group head to the target temperature. This helps ensure consistent extraction temperatures.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const result = await ctx.sendToDevice<ActionResponse>("/api/v1/action/preheat", "GET")
		return result
	},
})

/**
 * Reset the machine
 */
defineTool("reset_machine", {
	description: "Reset the machine state, useful if the machine is in an error state",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const result = await ctx.sendToDevice<ActionResponse>("/api/v1/action/reset", "GET")
		return result
	},
})
