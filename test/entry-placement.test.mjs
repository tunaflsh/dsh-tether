// 入口摆放:同一份客户端半边在 config.entry=footer / panel 下注册到不同插槽。
// 这里在 VM 里加载真正的 client.js,用假的 React/ctx 断言注册面和点击行为;
// 另加静态检查,确认 Host 注入位置全局行、注入脚本据此让出底部挂载。
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'

const CLIENT = new URL('../lib/client.js', import.meta.url)
const HOST = new URL('../index.js', import.meta.url)

function createReact() {
  const Fragment = Symbol.for('react.fragment')
  return {
    Fragment,
    createElement(type, props, ...children) {
      return { type, props, children }
    },
    useState(initial) {
      return [initial, () => {}]
    },
  }
}

/** 在 VM 里按给定入口位置加载 client.js。 */
function loadClient(entry) {
  const registrations = []
  const sandbox = {
    window: { __ModuleLoader__: { load: (registration) => registrations.push(registration) } },
    document: { documentElement: { lang: 'en' } },
    console: { warn: () => {} },
    setTimeout: () => 0,
    __DSH_TETHER_UI__: entry === undefined ? undefined : { entry },
  }
  sandbox.globalThis = sandbox
  vm.createContext(sandbox)
  vm.runInContext(readFileSync(CLIENT, 'utf8'), sandbox, { filename: 'lib/client.js' })
  assert.equal(registrations.length, 1)
  const React = createReact()
  const exp = registrations[0].factory((specifier) => {
    if (specifier === 'react') return React
    throw new Error(`unexpected require: ${specifier}`)
  })
  return { exp, sandbox, React }
}

function applyClient(exp) {
  let injected
  let registered
  exp.apply({
    slots: {
      inject(key, callback) {
        injected = key
        callback()
      },
      register(options, component) {
        registered = { options, component }
        return () => {}
      },
    },
  })
  return { injected, registered }
}

test('footer mode registers the footer anchor', () => {
  const { exp, sandbox } = loadClient('footer')
  const { injected, registered } = applyClient(exp)
  assert.equal(injected, 'sidebar.footer.action')
  assert.equal(registered.options.id, 'tether-hosts')
  const node = registered.component({})
  assert.equal(node.type, 'div')
  assert.equal(node.props['data-dsh-tether'], 'footer-anchor')
  assert.equal(node.props.style.display, 'contents')
  assert.equal(sandbox.__DSH_TETHER_OPEN__, undefined)
})

test('missing config falls back to the footer', () => {
  const { exp } = loadClient(undefined)
  const { injected } = applyClient(exp)
  assert.equal(injected, 'sidebar.footer.action')
})

test('panel mode registers a More-menu row and opens through the script global', () => {
  const { exp, sandbox, React } = loadClient('panel')
  const { injected, registered } = applyClient(exp)
  assert.equal(injected, 'sidebar.panellist.actions')
  assert.equal(registered.options.id, 'tether-hosts')
  assert.equal(typeof registered.options.order, 'number')

  React.createElement = ((original) => (type, props, ...children) => original(type, props, ...children))(React.createElement)
  const node = registered.component({ onDismiss: () => { sandbox.dismissed = true } })
  assert.equal(node.type, React.Fragment)
  const button = node.children.find((child) => child.type === 'button')
  assert.equal(button.props.role, 'menuitem')
  assert.equal(button.props['data-dsh-tether'], 'menu-row')
  assert.match(button.props.className, /dsh-tether-menu-row/)

  let opened = 0
  sandbox.__DSH_TETHER_OPEN__ = () => { opened += 1 }
  button.props.onClick()
  assert.equal(opened, 1)
  assert.equal(sandbox.dismissed, true)
})

test('host injects the placement global and the script stands down in panel mode', () => {
  const host = readFileSync(HOST, 'utf8')
  assert.match(host, /kind: 'global', name: '__DSH_TETHER_UI__'/)
  assert.match(host, /function uiEntry\(value\)/)
  assert.match(host, /function entryInPanel\(\)/)
  assert.match(host, /if \(entryInPanel\(\)\) return/)
})
