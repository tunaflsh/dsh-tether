// 侧栏底部的 `sidebar.footer.action` 归 React 所有。这里注册一个正式插槽
// 条目——一个 display:contents 的空锚点,注入脚本把「连接手机」按钮挂进
// 锚点里。React 只提交锚点本身,不托管它的子节点,所以按钮和 dsh-session
// 等同样走插槽的条目排在同一列,不再直接往 React 的容器里 append。
// 注入脚本找不到锚点(旧宿主)时退回直接挂插槽,行为与旧版一致。
window.__ModuleLoader__.load({
  id: 'dsh-plugin-tether',
  factory: (require) => {
    const React = require('react');

    function TetherFooterAnchor() {
      // display:contents 让锚点不生成盒子:按钮仍是 footerActions 的直接
      // flex 子项,几何与直接挂进插槽时一致。
      return React.createElement('div', {
        'data-dsh-tether': 'footer-anchor',
        style: { display: 'contents' },
      });
    }

    function apply(ctx) {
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
