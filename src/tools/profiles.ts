/**
 * Profile tools for Meticulous espresso machine
 * Manages espresso extraction profiles
 */

import type { LastProfileIdent, ProfileIdent } from "@meticulous-home/espresso-api"
import type { Profile } from "@meticulous-home/espresso-profile"
import { z } from "zod"
import { defineTool } from "./registry.js"

/**
 * Profile JSON Schema for AI-assisted profile creation
 * This schema describes the structure of an espresso extraction profile
 */
const PROFILE_SCHEMA = {
	$schema: "http://json-schema.org/draft-07/schema#",
	title: "Meticulous Espresso Profile",
	description: "Schema for creating custom espresso extraction profiles for Meticulous machines",
	type: "object",
	required: [
		"name",
		"id",
		"author",
		"author_id",
		"previous_authors",
		"temperature",
		"final_weight",
		"variables",
		"stages",
	],
	properties: {
		name: {
			type: "string",
			description: "Display name for the profile",
		},
		id: {
			type: "string",
			description: "Unique identifier (UUID recommended)",
		},
		author: {
			type: "string",
			description: "Name of the profile creator",
		},
		author_id: {
			type: "string",
			description: "Unique identifier for the author",
		},
		previous_authors: {
			type: "array",
			description: "List of previous authors if this profile was derived from another",
			items: {
				type: "object",
				properties: {
					name: { type: "string" },
					author_id: { type: "string" },
					profile_id: { type: "string" },
				},
			},
		},
		temperature: {
			type: "number",
			description: "Target brew temperature in Celsius (typically 88-96)",
		},
		final_weight: {
			type: "number",
			description: "Target output weight in grams (typically 30-50 for espresso)",
		},
		display: {
			type: "object",
			description: "Optional display settings",
			properties: {
				image: { type: "string", description: "Image filename" },
				accentColor: { type: "string", description: "Hex color code" },
				shortDescription: { type: "string", maxLength: 100 },
				description: { type: "string" },
			},
		},
		variables: {
			type: "array",
			description: "Reusable variables that can be referenced in stages",
			items: {
				type: "object",
				required: ["name", "key", "type", "value"],
				properties: {
					name: { type: "string", description: "Display name" },
					key: { type: "string", description: "Reference key (e.g., 'var_dose')" },
					type: {
						type: "string",
						enum: ["power", "flow", "pressure", "weight", "time", "piston_position"],
					},
					value: { type: "number" },
				},
			},
		},
		stages: {
			type: "array",
			description: "Extraction stages executed in order",
			items: {
				type: "object",
				required: ["name", "key", "type", "dynamics"],
				properties: {
					name: { type: "string", description: "Stage display name" },
					key: { type: "string", description: "Unique stage key" },
					type: {
						type: "string",
						enum: ["power", "flow", "pressure"],
						description: "Control mode for this stage",
					},
					temperature_delta: {
						type: "number",
						description: "Temperature offset from base temperature",
					},
					dynamics: {
						type: "object",
						required: ["points", "over", "interpolation"],
						description: "How the control value changes over time/weight/position",
						properties: {
							points: {
								type: "array",
								description:
									"Array of [x, y] points where x is the 'over' value and y is the control value",
								items: {
									type: "array",
									items: [
										{ oneOf: [{ type: "number" }, { type: "string" }] },
										{ oneOf: [{ type: "number" }, { type: "string" }] },
									],
									minItems: 2,
									maxItems: 2,
								},
							},
							over: {
								type: "string",
								enum: ["piston_position", "time", "weight"],
								description: "What the x-axis represents",
							},
							interpolation: {
								type: "string",
								enum: ["none", "linear", "curve"],
								description: "How to interpolate between points",
							},
						},
					},
					exit_triggers: {
						type: "array",
						description: "Conditions that end this stage and move to the next",
						items: {
							type: "object",
							required: ["type", "value"],
							properties: {
								type: {
									type: "string",
									enum: [
										"time",
										"weight",
										"pressure",
										"flow",
										"piston_position",
										"power",
										"user_interaction",
									],
								},
								value: { oneOf: [{ type: "number" }, { type: "string" }] },
								relative: {
									type: "boolean",
									description: "If true, value is relative to stage start",
								},
								comparison: { type: "string", enum: [">=", "<="] },
							},
						},
					},
					limits: {
						type: "array",
						description: "Safety limits during this stage",
						items: {
							type: "object",
							required: ["type", "value"],
							properties: {
								type: { type: "string", enum: ["pressure", "flow"] },
								value: { oneOf: [{ type: "number" }, { type: "string" }] },
							},
						},
					},
				},
			},
		},
	},
}

/**
 * List all available profiles
 */
defineTool("list_profiles", {
	description: "List all saved espresso extraction profiles with their names and basic info",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const profiles = await ctx.sendToDevice<ProfileIdent[]>("/api/v1/profile/list", "GET")
		return profiles
	},
})

/**
 * Get a specific profile by ID
 */
defineTool("get_profile", {
	description:
		"Get the full details of a specific espresso profile including all extraction parameters and steps",
	parameters: z.object({
		profile_id: z.string().describe("The ID of the profile to retrieve"),
	}),
	execute: async (params, ctx) => {
		const profile = await ctx.sendToDevice<Profile>(
			`/api/v1/profile/get/${params.profile_id}`,
			"GET",
		)
		return profile
	},
})

/**
 * Load a profile for the next extraction
 */
defineTool("load_profile", {
	description:
		"Load a specific profile to be used for the next espresso extraction. The machine will use these settings when brewing starts.",
	parameters: z.object({
		profile_id: z.string().describe("The ID of the profile to load"),
	}),
	execute: async (params, ctx) => {
		const result = await ctx.sendToDevice<ProfileIdent>(
			`/api/v1/profile/load/${params.profile_id}`,
			"GET",
		)
		return result
	},
})

/**
 * Get the last loaded profile
 */
defineTool("get_last_profile", {
	description: "Get the profile that was most recently loaded, including when it was loaded",
	parameters: z.object({}),
	execute: async (_params, ctx) => {
		const profile = await ctx.sendToDevice<LastProfileIdent>("/api/v1/profile/last", "GET")
		return profile
	},
})

/**
 * Get the profile schema for creating new profiles
 */
defineTool("get_profile_schema", {
	description:
		"Get the JSON schema for creating custom espresso extraction profiles. Use this to understand the structure before creating a new profile with save_profile.",
	parameters: z.object({}),
	execute: async () => {
		return {
			schema: PROFILE_SCHEMA,
			tips: {
				stages:
					"Profiles typically have 3-5 stages: preinfusion, infusion ramp, main extraction, and optionally a decline phase",
				variables:
					"Use variables for values you might want to adjust later (dose weight, target yield, etc.)",
				exit_triggers:
					"Each stage needs at least one exit trigger to know when to proceed to the next stage",
				typical_values: {
					temperature: "88-96°C depending on roast level (lighter roasts = higher temp)",
					preinfusion_pressure: "2-4 bar for 5-10 seconds",
					main_pressure: "6-9 bar",
					flow_rate: "1.5-3 ml/s",
					final_weight: "Usually 2-2.5x the dose (e.g., 18g dose → 36-45g yield)",
				},
			},
			example: {
				name: "Simple Espresso",
				id: "example-uuid-here",
				author: "Claude",
				author_id: "claude-ai",
				previous_authors: [],
				temperature: 93,
				final_weight: 36,
				variables: [
					{ name: "Dose", key: "var_dose", type: "weight", value: 18 },
					{ name: "Yield", key: "var_yield", type: "weight", value: 36 },
				],
				stages: [
					{
						name: "Preinfusion",
						key: "preinfusion",
						type: "pressure",
						dynamics: {
							points: [[0, 3]],
							over: "time",
							interpolation: "none",
						},
						exit_triggers: [{ type: "time", value: 8 }],
					},
					{
						name: "Extraction",
						key: "extraction",
						type: "pressure",
						dynamics: {
							points: [[0, 9]],
							over: "time",
							interpolation: "none",
						},
						exit_triggers: [{ type: "weight", value: "var_yield" }],
					},
				],
			},
		}
	},
})

/**
 * Save a new profile to the machine
 */
defineTool("save_profile", {
	description:
		"Save a new espresso extraction profile to the Meticulous machine. Use get_profile_schema first to understand the required format. The profile will be available immediately on the machine.",
	parameters: z.object({
		profile: z
			.object({
				name: z.string().describe("Display name for the profile"),
				id: z.string().describe("Unique identifier (use a UUID)"),
				author: z.string().describe("Name of the profile creator"),
				author_id: z.string().describe("Unique identifier for the author"),
				previous_authors: z
					.array(
						z.object({
							name: z.string(),
							author_id: z.string(),
							profile_id: z.string(),
						}),
					)
					.default([]),
				temperature: z.number().describe("Target brew temperature in Celsius"),
				final_weight: z.number().describe("Target output weight in grams"),
				display: z
					.object({
						image: z.string().optional(),
						accentColor: z.string().optional(),
						shortDescription: z.string().optional(),
						description: z.string().optional(),
					})
					.optional(),
				variables: z.array(
					z.object({
						name: z.string(),
						key: z.string(),
						type: z.enum(["power", "flow", "pressure", "weight", "time", "piston_position"]),
						value: z.number(),
					}),
				),
				stages: z.array(
					z.object({
						name: z.string(),
						key: z.string(),
						type: z.enum(["power", "flow", "pressure"]),
						temperature_delta: z.number().optional(),
						dynamics: z.object({
							points: z.array(z.array(z.union([z.number(), z.string()]))),
							over: z.enum(["piston_position", "time", "weight"]),
							interpolation: z.enum(["none", "linear", "curve"]),
						}),
						exit_triggers: z
							.array(
								z.object({
									type: z.enum([
										"time",
										"weight",
										"pressure",
										"flow",
										"piston_position",
										"power",
										"user_interaction",
									]),
									value: z.union([z.number(), z.string()]),
									relative: z.boolean().optional(),
									comparison: z.enum([">=", "<="]).optional(),
								}),
							)
							.optional(),
						limits: z
							.array(
								z.object({
									type: z.enum(["pressure", "flow"]),
									value: z.union([z.number(), z.string()]),
								}),
							)
							.optional(),
					}),
				),
			})
			.describe("The complete profile object following the schema from get_profile_schema"),
	}),
	execute: async (params, ctx) => {
		const result = await ctx.sendToDevice<ProfileIdent>(
			"/api/v1/profile/save",
			"POST",
			params.profile,
		)
		return {
			success: true,
			message: `Profile "${params.profile.name}" saved successfully`,
			profile_id: result.profile?.id || params.profile.id,
			change_id: result.change_id,
		}
	},
})
