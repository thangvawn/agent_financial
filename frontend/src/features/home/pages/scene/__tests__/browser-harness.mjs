import { createRequire } from 'node:module'
import { readFileSync, realpathSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const dependencyRoot = process.env.SCENE_QA_DEPS || process.cwd()
export const requireDependency = createRequire(resolve(dependencyRoot, 'package.json'))
const { createServer } = await import(pathToFileURL(requireDependency.resolve('vite')))
const { default: react } = await import(pathToFileURL(requireDependency.resolve('@vitejs/plugin-react')))

export async function startHarness() {
  const root = realpathSync(process.env.SCENE_QA_ROOT || process.cwd())
  const override = process.env.SCENE_QA_OVERRIDE
  const source = `
    import React from 'react';
    import { createRoot } from 'react-dom/client';
    import HomeMarketScene from '/src/features/home/pages/scene/HomeMarketScene.jsx';
    import { ThemeContext } from '/src/shared/theme/appTheme.js';
    const root = createRoot(document.getElementById('root'));
    window.mountScene = (ticker = 'FPT', theme = 'dark') => {
      document.documentElement.dataset.theme = theme;
      document.body.style.background = theme === 'light' ? '#edf3f3' : '#081522';
      root.render(React.createElement(React.StrictMode, null,
        React.createElement(ThemeContext.Provider, { value: { theme } },
          React.createElement(HomeMarketScene, { activeTicker: ticker, className: 'qa-scene' }))));
    };
    window.unmountScene = () => root.render(null);
    window.mountScene();
  `
  const server = await createServer({
    root, configFile: false, logLevel: 'error',
    optimizeDeps: { noDiscovery: true, include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'three'] },
    cacheDir: resolve(process.env.SCENE_QA_OUTPUT || '/tmp/northstar-scene-qa', 'vite-cache'),
    resolve: { alias: ['react', 'react-dom', 'three'].map(name => ({
      find: name, replacement: resolve(dependencyRoot, 'node_modules', name),
    })) },
    plugins: [react(), {
      name: 'home-scene-qa',
      configureServer(vite) {
        vite.middlewares.use('/__scene_qa__', async (_request, response) => {
          response.setHeader('Content-Type', 'text/html')
          response.end(await vite.transformIndexHtml('/__scene_qa__', `
            <!doctype html><html lang="vi"><head><meta name="viewport" content="width=device-width, initial-scale=1">
            <style>body{margin:0}#root{width:min(100vw,840px);height:580px;margin:auto}.spacer{height:1400px}</style>
            </head><body><div id="root"></div><div class="spacer"></div>
            <script type="module" src="/@id/virtual:scene-qa"></script></body></html>`))
        })
      },
      resolveId(id) { if (id === 'virtual:scene-qa') return id },
      load(id) {
        if (id === 'virtual:scene-qa') return source
        for (const name of ['lifecycle.js', 'environment.js']) {
          if (override && id === resolve(root, 'src/features/home/pages/scene', name)) {
            return readFileSync(resolve(override, name), 'utf8')
          }
        }
      },
    }],
    server: { host: '127.0.0.1', port: 0 },
  })
  await server.listen()
  return { server, url: `http://127.0.0.1:${server.httpServer.address().port}/__scene_qa__` }
}
