import '@testing-library/dom';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { spyElementPrototypes } from '@rc-component/util';
import React from 'react';
import Tabs from '../src';
import type { TabsProps } from '../src/Tabs';
import type { HackInfo } from './common/util';
import { getOffsetSizeFunc, waitFakeTimer } from './common/util';

global.animated = null;

jest.mock('../src/TabPanelList', () => {
  const Origin = jest.requireActual('../src/TabPanelList').default;

  return (props: any) => {
    global.animated = props.animated;
    return <Origin {...props} />;
  };
});

describe('Tabs.Basic', () => {
  let domSpy: ReturnType<typeof spyElementPrototypes>;

  const hackOffsetInfo: HackInfo = {};

  beforeEach(() => {
    jest.useFakeTimers();
    Object.keys(hackOffsetInfo).forEach(key => {
      delete hackOffsetInfo[key];
    });

    global.animated = null;
  });

  beforeAll(() => {
    domSpy = spyElementPrototypes(HTMLElement, {
      scrollIntoView: () => {},
      offsetWidth: {
        get: getOffsetSizeFunc(hackOffsetInfo),
      },
    });
  });

  afterAll(() => {
    domSpy.mockRestore();
  });

  function getTabs(props: TabsProps = null) {
    const mergedProps = {
      items: [
        {
          label: 'light',
          key: 'light',
          children: 'Light',
        },
        {
          label: 'bamboo',
          key: 'bamboo',
          children: 'Bamboo',
        },
        {
          label: 'cute',
          key: 'cute',
          children: 'Cute',
        },
      ],
      ...props,
    };

    return <Tabs {...mergedProps} />;
  }

  it('Normal', () => {
    const { container } = render(getTabs({ defaultActiveKey: 'bamboo' }));

    expect(container.firstChild).toMatchSnapshot();
  });

  it('disabled not change', () => {
    const onChange = jest.fn();

    const { container } = render(
      getTabs({
        defaultActiveKey: 'light',
        items: [
          {
            label: 'light',
            key: 'light',
            children: 'Light',
          },
          {
            label: 'disabled',
            key: 'disabled',
            children: 'Disabled',
            disabled: true,
          },
        ],
      }),
    );

    fireEvent.click(container.querySelector('.rc-tabs-tab-disabled'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Skip invalidate children', () => {
    const { container } = render(
      getTabs({
        items: [
          {
            label: 'light',
            key: 'light',
            children: 'Light',
          },
          'not me' as any,
        ],
      }),
    );

    expect(container.firstChild).toMatchSnapshot();
  });

  it('nothing for empty tabs', () => {
    render(getTabs({ items: null }));
  });

  it('strictMode should show correct ink bar', () => {
    jest.useFakeTimers();

    const { container } = render(
      <React.StrictMode>
        <Tabs
          items={new Array(2).fill(0).map((_, index) => ({
            label: `Tab ${index}`,
            key: `${index}`,
            children: `Content of Tab Pane ${index}`,
          }))}
          activeKey="0"
        />
      </React.StrictMode>,
    );

    for (let i = 0; i < 10; i += 1) {
      act(() => {
        jest.runAllTimers();
      });
    }

    expect(container.querySelector<HTMLElement>('.rc-tabs-ink-bar')).toHaveStyle({
      width: '20px',
    });
    jest.useRealTimers();
  });

  it('same width in windows call resize', async () => {
    const App = () => {
      const [list, setList] = React.useState([
        {
          label: `Tab 1`,
          key: '1',
          children: `Content of Tab Pane 1`,
        },
        {
          label: `Tab 2`,
          key: '2',
          children: `Content of Tab Pane 2`,
        },
        {
          label: `Tab 3`,
          key: '3',
          children: `Content of Tab Pane 3`,
        },
      ]);
      const changeItems = () => {
        const listCp = [
          {
            label: `Tab 4`,
            key: '4',
            children: `Content of Tab Pane 4`,
          },
          {
            label: `Tab 5`,
            key: '5',
            children: `Content of Tab Pane 5`,
          },
          {
            label: `Tab 6`,
            key: '6',
            children: `Content of Tab Pane 6`,
          },
        ];
        setList(listCp);
      };
      return (
        <div className="App">
          <button id="changeItems" onClick={changeItems}>
            change
          </button>
          <Tabs items={list} />
        </div>
      );
    };

    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'change' }));
    expect(container.querySelector<HTMLElement>('.rc-tabs-ink-bar').offsetWidth).toBe(50);
  });

  describe('onChange and onTabClick should work', () => {
    const list: { name: string; trigger: (container: HTMLElement) => void }[] = [
      {
        name: 'outer div',
        trigger: container => fireEvent.click(container.querySelectorAll('.rc-tabs-tab')[2]),
      },
      {
        name: 'inner button',
        trigger: container =>
          fireEvent.click(container.querySelectorAll('.rc-tabs-tab .rc-tabs-tab-btn')[2]),
      },
    ];

    list.forEach(({ name, trigger }) => {
      it(name, () => {
        const onChange = jest.fn();
        const onTabClick = jest.fn();
        const { container } = render(getTabs({ onChange, onTabClick }));

        trigger(container);
        expect(onTabClick).toHaveBeenCalledWith('cute', expect.anything());
        expect(onChange).toHaveBeenCalledWith('cute');
      });
    });

    // https://github.com/ant-design/ant-design/issues/33032
    it('should not trigger onChange when click current tab', () => {
      const onChange = jest.fn();
      const onTabClick = jest.fn();
      const { container } = render(getTabs({ onChange, onTabClick }));

      fireEvent.click(container.querySelector('.rc-tabs-tab'));
      expect(onTabClick).toHaveBeenCalledWith('light', expect.anything());
      expect(onChange).not.toHaveBeenCalled();
    });
  });

  it('active first tab when children is changed', () => {
    const { container, rerender } = render(getTabs());
    rerender(
      getTabs({
        items: [
          {
            label: 'Yo',
            key: '2333',
            children: 'New',
          },
        ],
      }),
    );

    expect(container.querySelector('.rc-tabs-tab-active').textContent).toEqual('Yo');
  });

  it('active first tab when children is not changed at controlled mode', () => {
    const { container, rerender } = render(getTabs({ activeKey: 'light' }));
    expect(container.querySelector('.rc-tabs-tab-active').textContent).toEqual('light');

    rerender(
      getTabs({
        activeKey: 'light',
        items: [
          {
            label: 'Yo',
            key: '2333',
            children: 'New',
          },
        ],
      }),
    );
    expect(container.querySelector('.rc-tabs-tab-active')).toBeFalsy();
  });

  it('tabBarGutter should work', () => {
    const topTabs = render(getTabs({ tabBarGutter: 23 }));
    expect(topTabs.container.querySelectorAll('.rc-tabs-tab')[0]).toHaveStyle({
      marginInlineStart: undefined,
    });
    expect(topTabs.container.querySelectorAll('.rc-tabs-tab')[1]).toHaveStyle({
      marginInlineStart: '23px',
    });

    const rightTabs = render(getTabs({ tabBarGutter: 33, tabPosition: 'right' }));
    expect(rightTabs.container.querySelectorAll('.rc-tabs-tab')[0]).toHaveStyle({
      marginTop: undefined,
    });
    expect(rightTabs.container.querySelectorAll('.rc-tabs-tab')[1]).toHaveStyle({
      marginTop: '33px',
    });
  });

  describe('renderTabBar', () => {
    it('works', () => {
      const renderTabBar = jest.fn((props, Component) => {
        return (
          <div className="my-wrapper">
            <Component {...props}>{node => <span className="my-node">{node}</span>}</Component>
          </div>
        );
      });
      const { container } = render(getTabs({ renderTabBar }));
      expect(container.querySelector('.my-wrapper')).toBeTruthy();
      expect(container.querySelector('.my-node')).toBeTruthy();
      expect(renderTabBar).toHaveBeenCalled();
    });
  });

  it('destroyOnHidden', () => {
    const props = {
      activeKey: 'light',
      destroyOnHidden: true,
      items: [
        {
          key: 'light',
          children: 'Light',
        },
        {
          key: 'bamboo',
          children: 'Bamboo',
        },
      ] as any,
    };

    const { container, rerender } = render(getTabs(props));

    function matchText(text: string) {
      expect(container.querySelectorAll('.rc-tabs-content')).toHaveLength(1);
      expect(container.querySelector('.rc-tabs-content-active').textContent).toEqual(text);
    }

    matchText('Light');

    rerender(
      getTabs({
        ...props,
        activeKey: 'bamboo',
      }),
    );
    matchText('Bamboo');
  });

  it('destroyOnHidden from TabPane', () => {
    const props = {
      activeKey: 'light',

      items: [
        {
          key: 'light',
          children: 'Light',
          destroyOnHidden: true,
        },
        {
          key: 'bamboo',
          children: 'Bamboo',
          destroyOnHidden: true,
        },
      ] as any,
    };

    const { container, rerender } = render(getTabs(props));

    function matchText(text: string) {
      expect(container.querySelectorAll('.rc-tabs-content')).toHaveLength(1);
      expect(container.querySelector('.rc-tabs-content-active').textContent).toEqual(text);
    }

    matchText('Light');

    rerender(
      getTabs({
        ...props,
        activeKey: 'bamboo',
      }),
    );
    matchText('Bamboo');
  });

  describe('editable', () => {
    it('no and', () => {
      const onEdit = jest.fn();
      const { container } = render(getTabs({ editable: { onEdit, showAdd: false } }));
      expect(container.querySelector('.rc-tabs-nav-add')).toBeFalsy();
    });

    it('add', () => {
      const onEdit = jest.fn();
      const { container } = render(getTabs({ editable: { onEdit } }));
      fireEvent.click(container.querySelector('.rc-tabs-nav-add'));
      expect(onEdit).toHaveBeenCalledWith('add', {
        key: undefined,
        event: expect.anything(),
      });
    });

    const list: { name: string; trigger: (node: Element) => void }[] = [
      {
        name: 'click',
        trigger: node => {
          fireEvent.click(node);
        },
      },
    ];

    list.forEach(({ name, trigger }) => {
      it(`remove by ${name}`, () => {
        const onEdit = jest.fn();
        const { container } = render(getTabs({ editable: { onEdit } }));

        const first = container.querySelector('.rc-tabs-tab-remove');
        trigger(first);

        // Should be button to enable press SPACE key to trigger
        expect(first instanceof HTMLButtonElement).toBeTruthy();

        expect(onEdit).toHaveBeenCalledWith('remove', {
          key: 'light',
          event: expect.anything(),
        });
      });
    });

    it('customize closeIcon', () => {
      const onEdit = jest.fn();
      const { container } = render(
        getTabs({
          editable: { onEdit },
          items: [
            {
              key: 'light',
              closeIcon: <span className="close-light" />,
              children: 'Light',
            },
          ] as any,
        }),
      );

      expect(
        container.querySelector('.rc-tabs-tab-remove').querySelector('.close-light'),
      ).toBeTruthy();
    });
    it('customize closeIcon', () => {
      const onEdit = jest.fn();
      const { container } = render(
        getTabs({
          editable: { onEdit },
          items: [
            {
              key: 'light',
              closeIcon: <span className="close-light" />,
              children: 'Light',
            },
          ] as any,
        }),
      );

      expect(
        container.querySelector('.rc-tabs-tab-remove').querySelector('.close-light'),
      ).toBeTruthy();
    });

    it('should render numeric close and remove icons', () => {
      const onEdit = jest.fn();
      const { container } = render(
        getTabs({
          editable: { onEdit, removeIcon: 0 },
          items: [
            {
              key: 'close-icon',
              label: 'Close icon',
              closeIcon: 0,
              children: 'Close icon',
            },
            {
              key: 'remove-icon',
              label: 'Remove icon',
              children: 'Remove icon',
            },
          ],
        }),
      );

      const removes = container.querySelectorAll('.rc-tabs-tab-remove');
      expect(removes).toHaveLength(2);
      expect(removes[0]).toHaveTextContent('0');
      expect(removes[1]).toHaveTextContent('0');
    });

    it.each([false, '', null, undefined])(
      'should fall back for a non-renderable remove icon: %p',
      removeIcon => {
        const onEdit = jest.fn();
        const { container } = render(
          getTabs({
            editable: { onEdit, removeIcon },
            items: [
              {
                key: 'fallback-icon',
                label: 'Fallback icon',
                closable: true,
                children: 'Fallback icon',
              },
            ],
          }),
        );

        expect(container.querySelector('.rc-tabs-tab-remove')).toHaveTextContent('×');
      },
    );

    it('should hide closeIcon when closeIcon is set to null or false', () => {
      const onEdit = jest.fn();
      const { container } = render(
        getTabs({
          editable: { onEdit },
          items: [
            {
              key: 'light1',
              closeIcon: null,
              children: 'Light',
            },
            {
              key: 'light2',
              closeIcon: false,
              children: 'Light',
            },
            {
              key: 'light3',
              closeIcon: null,
              closable: true,
              children: 'Light',
            },
            {
              key: 'light4',
              closeIcon: false,
              closable: true,
              children: 'Light',
            },
            {
              key: 'light5',
              closable: false,
              children: 'Light',
            },
          ] as any,
        }),
      );

      const removes = container.querySelectorAll('.rc-tabs-tab-remove');
      expect(removes.length).toBe(2);
      expect(
        container.querySelector('[data-node-key="light1"]').querySelector('.rc-tabs-tab-remove'),
      ).toBeFalsy();
      expect(
        container.querySelector('[data-node-key="light2"]').querySelector('.rc-tabs-tab-remove'),
      ).toBeFalsy();
      expect(
        container.querySelector('[data-node-key="light3"]').querySelector('.rc-tabs-tab-remove'),
      ).toBeTruthy();
      expect(
        container.querySelector('[data-node-key="light4"]').querySelector('.rc-tabs-tab-remove'),
      ).toBeTruthy();
      expect(
        container.querySelector('[data-node-key="light5"]').querySelector('.rc-tabs-tab-remove'),
      ).toBeFalsy();
    });
  });

  it('extra', () => {
    const { container } = render(getTabs({ tabBarExtraContent: 'Bamboo' }));
    expect(container.querySelector('.rc-tabs-extra-content').textContent).toEqual('Bamboo');
  });

  it('extra position', () => {
    const { container } = render(
      getTabs({ tabBarExtraContent: { left: 'Left Bamboo', right: 'Right Bamboo' } }),
    );
    expect(container.querySelector('.rc-tabs-extra-content').textContent).toEqual('Left Bamboo');

    expect(container.querySelectorAll('.rc-tabs-extra-content')[1].textContent).toEqual(
      'Right Bamboo',
    );
  });

  it('no break of empty object', () => {
    render(getTabs({ tabBarExtraContent: {} }));
  });

  describe('animated', () => {
    it('false', () => {
      render(getTabs({ animated: false }));
      expect(global.animated).toEqual({
        inkBar: false,
        tabPane: false,
      });
    });

    it('true', () => {
      render(getTabs({ animated: true }));
      expect(global.animated).toEqual({
        inkBar: true,
        tabPane: false,
      });
    });

    it('customize but !tabPaneMotion', () => {
      const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

      render(getTabs({ animated: { inkBar: false, tabPane: true } }));
      expect(global.animated).toEqual({
        inkBar: false,
        tabPane: false,
      });

      expect(errorSpy).toHaveBeenCalledWith(
        'Warning: `animated.tabPane` is true but `animated.tabPaneMotion` is not provided. Motion will not work.',
      );
      errorSpy.mockRestore();
    });

    it('customize', () => {
      render(getTabs({ animated: { inkBar: true, tabPane: true, tabPaneMotion: {} } }));
      expect(global.animated).toEqual(
        expect.objectContaining({
          inkBar: true,
          tabPane: true,
        }),
      );
    });
  });

  it('focus to scroll', () => {
    const { container, unmount } = render(getTabs());
    fireEvent.focus(container.querySelector('.rc-tabs-tab'));
    unmount();
  });

  it('tabBarStyle', () => {
    const { container } = render(getTabs({ tabBarStyle: { background: 'red' } }));
    expect(container.querySelector('.rc-tabs-nav')).toHaveStyle({ background: 'red' });
  });

  it('key contains double quote should not crash', () => {
    render(<Tabs items={[{ key: '"key"', label: 'test' }]} />);
  });

  it('key contains backslash or newline should not crash and still measures tab size', async () => {
    const items = [
      { key: 'C:\\Users\\app\\index.ts', label: 'path' },
      { key: 'trailing\\', label: 'trailing' },
      { key: 'line1\nline2', label: 'newline' },
    ];
    const { container, rerender } = render(<Tabs activeKey={items[0].key} items={items} />);
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '20px' });

    rerender(<Tabs activeKey={items[1].key} items={items} />);
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '20px' });

    rerender(<Tabs activeKey={items[2].key} items={items} />);
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '20px' });
  });

  it('key could be number', () => {
    render(<Tabs items={[{ key: 1 as any, label: 'test' }]} />);
  });

  it('support indicatorSize', async () => {
    const { container, rerender } = render(getTabs({ indicator: { size: 10 } }));
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '10px' });

    rerender(getTabs({ indicator: { size: origin => origin - 2 } }));
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '18px' });

    // 测试小数值的处理
    rerender(getTabs({ indicator: { size: origin => origin - 0.5 } }));
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: '19.5px' });

    // 测试防抖动功能
    rerender(getTabs({ indicator: { size: origin => origin - 0.1 } }));
    await waitFakeTimer();
    const initialWidth = (container.querySelector('.rc-tabs-ink-bar') as HTMLElement).style.width;

    rerender(getTabs({ indicator: { size: origin => origin - 0.2 } }));
    await waitFakeTimer();
    expect(container.querySelector('.rc-tabs-ink-bar')).toHaveStyle({ width: initialWidth });
  });

  it('Add span to text label when have icon', () => {
    const selectors = '.rc-tabs-tab .rc-tabs-tab-btn span';
    const { container, rerender } = render(
      <Tabs items={[{ key: 'key', label: 'test', icon: 'test' }]} />,
    );
    expect(container.querySelectorAll<HTMLSpanElement>(selectors).length).toBe(2);
    rerender(<Tabs items={[{ key: 'key', label: <div>test</div>, icon: 'test' }]} />);
    expect(container.querySelectorAll<HTMLSpanElement>(selectors).length).toBe(1);
  });

  it('support indicatorAlign', async () => {
    const { container: startContainer, rerender: rerenderStart } = render(
      <Tabs
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'start' }}
      />,
    );
    const { container: centerContainer } = render(
      <Tabs
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'center' }}
      />,
    );
    const { container: endContainer } = render(
      <Tabs
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'end' }}
      />,
    );

    await waitFakeTimer();

    const selectors = '.rc-tabs .rc-tabs-nav .rc-tabs-nav-list .rc-tabs-ink-bar';

    const startBar = startContainer.querySelector<HTMLDivElement>(selectors);
    const centerBar = centerContainer.querySelector<HTMLDivElement>(selectors);
    const endBar = endContainer.querySelector<HTMLDivElement>(selectors);

    expect(parseInt(startBar.style.left)).toBeLessThanOrEqual(parseInt(centerBar.style.left));
    expect(parseInt(centerBar.style.left)).toBeLessThanOrEqual(parseInt(endBar.style.left));

    // 测试动态切换 align
    rerenderStart(
      <Tabs
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'center' }}
      />,
    );
    await waitFakeTimer();
    const newStartBar = startContainer.querySelector<HTMLDivElement>(selectors);
    expect(parseInt(newStartBar.style.left)).toBe(parseInt(centerBar.style.left));
  });

  it('support indicatorAlign when tabPosition=left', async () => {
    const { container: startContainer, rerender: rerenderStart } = render(
      <Tabs
        tabPosition="left"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'start' }}
      />,
    );
    const { container: centerContainer } = render(
      <Tabs
        tabPosition="left"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'center' }}
      />,
    );
    const { container: endContainer } = render(
      <Tabs
        tabPosition="left"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'end' }}
      />,
    );

    await waitFakeTimer();

    const selectors = '.rc-tabs .rc-tabs-nav .rc-tabs-nav-list .rc-tabs-ink-bar';

    const startBar = startContainer.querySelector<HTMLDivElement>(selectors);
    const centerBar = centerContainer.querySelector<HTMLDivElement>(selectors);
    const endBar = endContainer.querySelector<HTMLDivElement>(selectors);

    expect(parseInt(startBar.style.top)).toBeLessThanOrEqual(parseInt(centerBar.style.top));
    expect(parseInt(centerBar.style.top)).toBeLessThanOrEqual(parseInt(endBar.style.top));

    // 测试动态切换 align
    rerenderStart(
      <Tabs
        tabPosition="left"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'center' }}
      />,
    );
    await waitFakeTimer();
    const newStartBar = startContainer.querySelector<HTMLDivElement>(selectors);
    expect(parseInt(newStartBar.style.top)).toBe(parseInt(centerBar.style.top));

    // 测试 RTL 模式下的位置
    const { container: rtlContainer } = render(
      <Tabs
        tabPosition="left"
        direction="rtl"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        indicator={{ size: origin => origin - 20, align: 'center' }}
      />,
    );
    await waitFakeTimer();
    const rtlBar = rtlContainer.querySelector<HTMLDivElement>(selectors);
    expect(rtlBar.style.transform).toContain('translateY(-50%)');
  });
  it('support classnames and styles', () => {
    const customClassNames = {
      indicator: 'custom-indicator',
      item: 'custom-item',
      body: 'custom-body',
      content: 'custom-content',
      header: 'custom-header',
    };
    const customStyles = {
      indicator: { background: 'red' },
      item: { color: 'blue' },
      body: { background: 'green' },
      content: { color: 'purple' },
      header: { background: 'yellow' },
    };
    const { container } = render(
      <Tabs
        tabPosition="left"
        items={[{ key: 'test', label: 'test', icon: 'test' }]}
        styles={customStyles}
        classNames={customClassNames}
      />,
    );
    const indicator = container.querySelector('.rc-tabs-ink-bar') as HTMLElement;
    const item = container.querySelector('.rc-tabs-tab') as HTMLElement;
    const body = container.querySelector('.rc-tabs-body') as HTMLElement;
    const content = container.querySelector('.rc-tabs-content') as HTMLElement;
    const header = container.querySelector('.rc-tabs-nav') as HTMLElement;

    expect(indicator).toHaveClass('custom-indicator');
    expect(item).toHaveClass('custom-item');
    expect(body).toHaveClass('custom-body');
    expect(content).toHaveClass('custom-content');
    expect(header).toHaveClass('custom-header');

    expect(indicator).toHaveStyle({ background: 'red' });
    expect(item).toHaveStyle({ color: 'blue' });
    expect(body).toHaveStyle({ background: 'green' });
    expect(content).toHaveStyle({ color: 'purple' });
    expect(header).toHaveStyle({ background: 'yellow' });
  });

  it('support classnames and styles for editable remove button', () => {
    const customClassNames = {
      remove: 'custom-remove',
    };
    const customStyles = {
      remove: { background: 'red' },
    };

    const { container } = render(
      <div style={{ width: 100 }}>
        <Tabs
          editable={{
            onEdit: () => {},
          }}
          tabPosition="left"
          items={Array.from({ length: 10 }).map((_, index) => ({
            key: `test-${index}`,
            label: `test-${index}`,
            icon: 'test',
          }))}
          styles={customStyles}
          classNames={customClassNames}
        />
      </div>,
    );

    expect(container.querySelector('.rc-tabs-tab-remove')).toHaveClass('custom-remove');
    expect(container.querySelector('.rc-tabs-tab-remove')).toHaveStyle({ background: 'red' });
  });
});
