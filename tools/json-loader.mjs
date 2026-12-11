// node module hook: import .json files as default exports (the game imports its data that way under Vite)
export async function load(url, context, next) {
  if (url.endsWith('.json')) { const fs = await import('node:fs'); return { format: 'module', shortCircuit: true, source: 'export default ' + fs.readFileSync(new URL(url), 'utf8') + ';' }; }
  return next(url, context);
}
export async function resolve(spec, context, next) {
  const r = await next(spec, { ...context, importAttributes: {} });
  return r;
}
