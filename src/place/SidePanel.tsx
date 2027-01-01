import { CloseButton, FocusTrap, Group, Title } from '@mantine/core';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useEscape } from '../ui/useEscape.ts';

interface Props {
  /** A new value moves the focus to the title again. */
  itemKey: string;
  title: string;
  isPhone: boolean;
  onClose: () => void;
  children: ReactNode;
}

/** Side window on desktop, where the map stays usable. Bottom sheet on phones, closed by a tap outside. */
export function SidePanel({ itemKey, title, isPhone, onClose, children }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const heading = useRef<HTMLHeadingElement>(null);

  // Give the focus back to the element that opened the panel.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      const target =
        opener instanceof HTMLElement && opener.isConnected && opener !== document.body
          ? opener
          : document.querySelector<HTMLElement>('[data-menu-button]');
      // After this render, because the panel is still in the page now.
      setTimeout(() => {
        if (!document.activeElement || document.activeElement === document.body) target?.focus();
      });
    };
  }, []);

  useEffect(() => heading.current?.focus(), [itemKey]);

  useEscape(true, onClose);

  return (
    <>
      {isPhone && (
        <div className="backdrop" data-testid="backdrop" aria-hidden="true" onClick={onClose} />
      )}
      <FocusTrap active={isPhone}>
        <div className="side-panel" role="dialog" aria-modal={isPhone} aria-labelledby={id}>
          <Group justify="space-between" align="flex-start" wrap="nowrap" mb="sm">
            <Title
              order={2}
              size="h3"
              id={id}
              ref={heading}
              tabIndex={-1}
              data-autofocus
              className="panel-title"
            >
              {title}
            </Title>
            <CloseButton size={44} iconSize={24} aria-label={t('common.close')} onClick={onClose} />
          </Group>
          {children}
        </div>
      </FocusTrap>
    </>
  );
}
