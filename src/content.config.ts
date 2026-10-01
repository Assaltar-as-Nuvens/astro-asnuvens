import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
	// Load Markdown and MDX files in the `src/content/blog/` directory.
	loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
	// Type-check frontmatter using a schema
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			description: z.string(),
			// Transform string to Date object
			pubDate: z.coerce.date(),
			updatedDate: z.coerce.date().optional(),
			heroImage: z.optional(image()),
		}),
});

const dossies = defineCollection({
	loader: glob({ base: './src/content/dossies', pattern: '**/*.md' }),
	schema: z.object({
		title: z.string(),
		description: z.string(),
		pubDate: z.coerce.date(),
		author: z.string().default('João Augusto de Souza Paranhos'),
		tags: z.array(z.string()).optional(),
		category: z.string().default('Dossiê'),
		status: z.enum(['publicado', 'em-campo', 'arquivo']).default('publicado'),
	}),
});

export const collections = { blog, dossies };
