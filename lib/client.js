// 侧栏入口的客户端半边。入口放哪由 Host 的 `config.entry` 决定,经
// `__DSH_TETHER_UI__` 全局行传进来:
//
// - `footer`(默认):注册 `sidebar.footer.action` 条目,渲染一个
//   display:contents 的空锚点,注入脚本把「连接手机」按钮挂进锚点。
//   React 只提交锚点本身,不托管它的子节点,按钮不会在重渲染时被带走。
// - `panel`:`sidebar.panellist.actions` 条目,即侧栏「更多」面板菜单里的
//   一行。这个列表不参与侧栏 pin,所以不会在侧栏多出一行常驻入口。
//
// 两种模式都靠注入脚本提供的 `__DSH_TETHER_OPEN__` 打开配对/设备界面。
window.__ModuleLoader__.load({
  id: 'dsh-plugin-tether',
  factory: (require) => {
    const React = require('react');

    // 界面语言跟 dsh 自己的设置走,判据与注入脚本的 tx() 一致
    const zhUi = () => /^zh/i.test(document.documentElement.lang || '');
    const tx = (zh, en) => (zhUi() ? zh : en);
    const inApp = () => globalThis.__DSH_TETHER_APP__ === true;

    // dsh 自己那套小图标的画法:16 视图框、1.3px 描边
    function phoneIcon(size) {
      return React.createElement('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.3,
        'aria-hidden': true,
      },
      React.createElement('rect', { x: 5.15, y: 2.15, width: 5.7, height: 11.7, rx: 1.6 }),
      React.createElement('path', { d: 'M7.1 11.6h1.8', strokeLinecap: 'round' }));
    }

    function footerLabel() {
      return inApp() ? tx('我的电脑', 'My computers') : tx('连接手机', 'Connect a phone');
    }

    /** Footer slot: an inert anchor the injected script mounts its row into. */
    function TetherFooterAnchor() {
      return React.createElement('div', {
        'data-dsh-tether': 'footer-anchor',
        style: { display: 'contents' },
      });
    }

    // 度量照 dsh 菜单项(MenuItemButton)逐项抄:13px/20px 字、34px 最小高度、
    // 6px 间距、14px 图标盒。菜单行与同一列表里的其它入口外观一致,不靠
    // 带内容哈希的类名。取不到变量时退回中性值。
    const MENU_CSS = [
      '.dsh-tether-menu-row {',
      '  display: flex; align-items: center; gap: 6px;',
      '  width: 100%; min-height: 34px; margin: 0; padding: 6px 8px; border: 0;',
      '  border-radius: var(--dsw-radius-md, 8px); background: transparent;',
      '  color: var(--dsw-alias-label-primary, inherit); font: inherit;',
      '  font-size: 13px; line-height: 20px;',
      '  text-align: left; cursor: pointer;',
      '}',
      '.dsh-tether-menu-row:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12)); }',
      '.dsh-tether-menu-row:focus-visible { background: var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12)); outline: none; }',
      '.dsh-tether-menu-icon {',
      '  display: inline-flex; flex: none; width: 14px; height: 14px;',
      '  align-items: center; justify-content: center; color: var(--dsw-alias-menu-icon, inherit);',
      '}',
      '.dsh-tether-menu-icon svg { width: 14px; height: 14px; }',
      '.dsh-tether-menu-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    ].join('\n');

    /** Panel menu: one More-menu row that opens the pairing page. */
    function TetherMenuRow(props) {
      const [notReady, setNotReady] = React.useState(false);
      const label = notReady
        ? tx('界面未就绪,重启 dsh', 'UI not ready — restart dsh')
        : footerLabel();
      const onClick = () => {
        const open = globalThis.__DSH_TETHER_OPEN__;
        if (typeof open !== 'function') {
          console.warn('[dsh-tether] injected UI is not loaded; cannot open the pairing page');
          setNotReady(true);
          globalThis.setTimeout(() => setNotReady(false), 2500);
          return;
        }
        // 先收菜单再开界面,避免两层浮层叠着
        props.onDismiss?.();
        open();
      };
      return React.createElement(React.Fragment, null,
        React.createElement('style', { 'data-dsh-tether': 'menu-style' }, MENU_CSS),
        React.createElement('button', {
          type: 'button',
          role: 'menuitem',
          className: 'dsh-tether-menu-row',
          'data-dsh-tether': 'menu-row',
          onClick,
        },
        React.createElement('span', { className: 'dsh-tether-menu-icon', 'aria-hidden': true }, phoneIcon(14)),
        React.createElement('span', { className: 'dsh-tether-menu-label' }, label)));
    }

    function apply(ctx) {
      const panel = globalThis.__DSH_TETHER_UI__?.entry === 'panel';
      if (panel) {
        ctx.slots.inject('sidebar.panellist.actions', () =>
          ctx.slots.register(
            {
              name: 'sidebar.panellist.actions',
              id: 'tether-hosts',
              order: 40,
            },
            TetherMenuRow,
          ));
        return;
      }
      ctx.slots.inject('sidebar.footer.action', () =>
        ctx.slots.register(
          {
            name: 'sidebar.footer.action',
            id: 'tether-hosts',
            order: 40,
          },
          TetherFooterAnchor,
        ));
    }

    return { name: 'dsh-plugin-tether', inject: ['slots'], apply };
  },
});
