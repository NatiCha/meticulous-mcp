/**
 * History tools for Meticulous espresso machine
 * Access shot history and statistics
 */

import type {
	HistoryEntry,
	HistoryResponse,
	HistoryStats,
	RateShotResponse,
} from "@meticulous-home/espresso-api"
import { z } from "zod"
import { defineTool } from "./registry.js"

/**
 * Slim down a shot entry by reducing profile to just id/name
 */
function slimShotEntry(entry: HistoryEntry) {
	return {
		id: entry.id,
		db_key: entry.db_key,
		time: entry.time,
		name: entry.name,
		rating: entry.rating,
		profile: entry.profile
			? {
					id: entry.profile.id,
					name: entry.profile.name,
				}
			: null,
	}
}

/**
 * Search shot history with filters
 * Returns lightweight results by default (no timeseries data, slim profiles)
 */
defineTool("search_shot_history", {
	description:
		"Search and list espresso shots with optional filters. Returns lightweight results by default. Use get_shot_details to get full timeseries data for a specific shot.",
	parameters: z.object({
		query: z.string().optional().describe("Search by profile name or stage name"),
		start_date: z.string().optional().describe("Start date in ISO format (e.g. 2024-01-01)"),
		end_date: z.string().optional().describe("End date in ISO format (e.g. 2024-01-31)"),
		max_results: z
			.number()
			.optional()
			.default(20)
			.describe("Maximum number of results (default: 20)"),
	}),
	execute: async (params, ctx) => {
		const history = await ctx.sendToDevice<HistoryResponse>("/api/v1/history", "POST", {
			query: params.query,
			start_date: params.start_date,
			end_date: params.end_date,
			max_results: params.max_results ?? 20,
			dump_data: false, // Always lightweight for search
		})

		// Slim down the response - strip full profiles
		return {
			history: history.history.map(slimShotEntry),
		}
	},
})

/**
 * Get full shot details by ID including timeseries data
 */
defineTool("get_shot_details", {
	description:
		"Get full details for a specific shot by ID, including complete timeseries data (pressure, flow, weight, temperature over time). Use search_shot_history first to find shot IDs.",
	parameters: z.object({
		shot_id: z
			.union([z.string(), z.number()])
			.describe("The shot ID (uuid string) or db_key (number)"),
	}),
	execute: async (params, ctx) => {
		const history = await ctx.sendToDevice<HistoryResponse>("/api/v1/history", "POST", {
			ids: [params.shot_id],
			max_results: 1,
			dump_data: true, // Full timeseries data
		})

		if (!history.history || history.history.length === 0) {
			return { error: "Shot not found" }
		}

		return history.history[0]
	},
})

/**
 * Get the last shot (summary only)
 */
defineTool("get_last_shot", {
	description:
		"Get summary information about the most recent espresso shot. Returns metadata and profile info without full timeseries. Use get_shot_details with the returned ID for full data.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const shot = await ctx.sendToDevice<HistoryEntry | null>("/api/v1/history/last", "GET")

		if (!shot) {
			return { message: "No shots recorded yet" }
		}

		// Return summary without the large data array
		return {
			id: shot.id,
			db_key: shot.db_key,
			time: shot.time,
			name: shot.name,
			rating: shot.rating,
			profile: shot.profile
				? {
						id: shot.profile.id,
						name: shot.profile.name,
					}
				: null,
			// Include summary stats from the data if available
			summary: shot.data?.length
				? {
						duration_seconds: shot.data.length > 0 ? shot.data[shot.data.length - 1].time : 0,
						data_points: shot.data.length,
						final_weight: shot.data.length > 0 ? shot.data[shot.data.length - 1].shot.weight : 0,
						peak_pressure: Math.max(...shot.data.map((d) => d.shot.pressure)),
						avg_temperature:
							shot.data.reduce((sum, d) => sum + d.shot.temperature, 0) / shot.data.length,
					}
				: null,
		}
	},
})

/**
 * Get the current shot (if brewing)
 */
defineTool("get_current_shot", {
	description:
		"Get information about the currently brewing shot. Returns brewing status and live data if a shot is in progress.",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const shot = await ctx.sendToDevice<HistoryEntry | null>("/api/v1/history/current", "GET")

		if (!shot) {
			return { brewing: false, message: "No shot currently brewing" }
		}

		return {
			brewing: true,
			id: shot.id,
			name: shot.name,
			profile: shot.profile
				? {
						id: shot.profile.id,
						name: shot.profile.name,
					}
				: null,
			current: shot.data?.length
				? {
						elapsed_seconds: shot.data[shot.data.length - 1].time,
						pressure: shot.data[shot.data.length - 1].shot.pressure,
						flow: shot.data[shot.data.length - 1].shot.flow,
						weight: shot.data[shot.data.length - 1].shot.weight,
						temperature: shot.data[shot.data.length - 1].shot.temperature,
					}
				: null,
		}
	},
})

/**
 * Get history statistics
 */
defineTool("get_history_stats", {
	description:
		"Get aggregate statistics about your espresso shots including total shots and usage by profile",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const stats = await ctx.sendToDevice<HistoryStats>("/api/v1/history/stats", "GET")
		return stats
	},
})

/**
 * Rate a shot
 */
defineTool("rate_shot", {
	description: "Rate a shot as like or dislike, or remove the rating",
	parameters: z.object({
		shot_id: z.number().describe("The database ID (db_key) of the shot to rate"),
		rating: z
			.enum(["like", "dislike"])
			.nullable()
			.describe("Rating: 'like', 'dislike', or null to remove"),
	}),
	execute: async (params, ctx) => {
		const result = await ctx.sendToDevice<RateShotResponse>(
			`/api/v1/history/rating/${params.shot_id}`,
			"POST",
			{ rating: params.rating },
		)
		return result
	},
})
