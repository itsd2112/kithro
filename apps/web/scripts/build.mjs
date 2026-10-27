// The shared local .env configures the API as development. Set the frontend
// build environment before Vite resolves that file, so release assets always
// use React's production runtime without changing the user's API environment.
process.env.NODE_ENV = 'production';
const { build } = await import('vite');
await build({
  plugins: [
    {
      name: 'aaspaas-production-guard',
      configResolved(config) {
        if (!config.isProduction) throw new Error('Release assets require production mode.');
      },
    },
  ],
});
