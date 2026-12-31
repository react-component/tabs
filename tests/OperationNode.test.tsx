import { KeyCode } from '@rc-component/util';
import { act, fireEvent, render } from '@testing-library/react';
import React from 'react';
import OperationNode from '../src/TabNavList/OperationNode';

it.each(['disabled', 'removed'])('skips a highlighted overflow tab that is %s', async change => {
  const onTabClick = jest.fn();
  const first = { key: 'a', label: 'First' };
  const second = { key: 'b', label: 'Second' };
  const props = {
    id: 'tabs',
    prefixCls: 'rc-tabs',
    activeKey: 'visible',
    mobile: false,
    rtl: false,
    onTabClick,
  };
  const { getByRole, rerender } = render(<OperationNode {...props} tabs={[first, second]} />);
  const more = getByRole('button');
  const press = (which: number) => fireEvent.keyDown(more, { which, keyCode: which });
  press(KeyCode.DOWN);
  press(KeyCode.DOWN);
  expect(getByRole('listbox')).toHaveAttribute('aria-activedescendant', 'tabs-more-popup-a');

  const tabs = change === 'removed' ? [second] : [{ ...first, disabled: true }, second];
  rerender(<OperationNode {...props} tabs={tabs} />);
  press(KeyCode.ENTER);
  expect(onTabClick).not.toHaveBeenCalled();
  expect(getByRole('listbox')).not.toHaveAttribute('aria-activedescendant');

  press(KeyCode.DOWN);
  press(KeyCode.ENTER);
  await act(async () => {});
  expect(onTabClick).toHaveBeenCalledWith('b', expect.anything());
});
