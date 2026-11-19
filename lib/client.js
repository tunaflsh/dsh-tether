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
    // 菜单行直接用 dsh 自己的行组件,不抄任何数值:字号、行高、内外边距、
    // 图标盒、悬停/焦点态都跟着宿主走,主题或版本改了也不用在这里追。
    // 只在 panel 模式里取,footer 模式不依赖这个基础模块。
    let MenuItemButton = null;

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

    /** Panel menu: one More-menu row that opens the pairing page. */
    function TetherMenuRow(props) {
      const [notReady, setNotReady] = React.useState(false);
      const label = notReady
        ? tx('界面未就绪,重启 dsh', 'UI not ready — restart dsh')
        : footerLabel();
      const onSelect = () => {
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
      return React.createElement(MenuItemButton, {
        icon: phoneIcon(14),
        onSelect,
        'data-dsh-tether': 'menu-row',
      }, label);
    }

    function apply(ctx) {
      const panel = globalThis.__DSH_TETHER_UI__?.entry === 'panel';
      if (panel) {
        ({ MenuItemButton } = require('@deepseek-ai/dsh-client-ui-primitives'));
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
