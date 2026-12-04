import { defineCliConfig } from 'sanity/cli'

// Lets `npx sanity ...` find this project. The project ID is public.
export default defineCliConfig({
  api: {
    projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'zpznp62m',
    dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || 'development',
  },
})
