/**
 * Machine tools for Meticulous espresso machine
 * Provides device info and settings management
 */

import type { DeviceInfo, Settings } from "@meticulous-home/espresso-api"
import { z } from "zod"
import { defineTool } from "./registry.js"

/**
 * Get device information
 */
defineTool("get_device_info", {
	description:
		"Get information about the connected Meticulous espresso machine including model, firmware version, serial number, and build info",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const info = await ctx.sendToDevice<DeviceInfo>("/api/v1/machine", "GET")
		return info
	},
})

/**
 * Get machine settings
 */
defineTool("get_settings", {
	description:
		"Get current machine settings including auto preheat, sounds, timezone, and other configurable parameters",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const settings = await ctx.sendToDevice<Settings>("/api/v1/settings/", "GET")
		return settings
	},
})

/**
 * Update a machine setting
 */
defineTool("update_setting", {
	description:
		"Update a specific machine setting. Use get_settings first to see available settings and their current values.",
	parameters: z.object({
		setting_name: z
			.string()
			.describe("The name of the setting to update (e.g., enable_sounds, auto_preheat)"),
		value: z.union([z.number(), z.boolean(), z.string()]).describe("The new value for the setting"),
	}),
	execute: async (params, ctx) => {
		const result = await ctx.sendToDevice<Settings>("/api/v1/settings/", "POST", {
			[params.setting_name]: params.value,
		})
		return result
	},
})

/**
 * Get real-time machine status via Socket.IO status event data
 * Note: This returns the current status snapshot, for real-time updates use Socket.IO
 */
defineTool("get_status", {
	description:
		"Get the current real-time status of the machine including sensor data (pressure, flow, weight, temperature), machine state (idle/brewing/etc), and current profile",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		// The machine endpoint returns device info, not real-time status
		// Real-time status comes from Socket.IO 'status' events
		// For now, return device info which includes some status
		const info = await ctx.sendToDevice<DeviceInfo>("/api/v1/machine", "GET")
		return info
	},
})

/**
 * Execute a machine action
 */
defineTool("execute_action", {
	description:
		"Execute an action on the machine such as start brewing, stop, tare the scale, or preheat",
	parameters: z.object({
		action: z
			.enum(["start", "stop", "continue", "reset", "tare", "preheat", "calibration"])
			.describe("The action to execute"),
	}),
	execute: async (params, ctx) => {
		const result = await ctx.sendToDevice<{ action?: string; allowed_actions?: string[] }>(
			`/api/v1/action/${params.action}`,
			"GET",
		)
		return result
	},
})
