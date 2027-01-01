import { Anchor, VisuallyHidden } from '@mantine/core';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

export function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Anchor
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      underline="always"
      className="long-text"
    >
      {children}
      <span aria-hidden="true"> ↗</span>
      <VisuallyHidden> ({t('place.newTab')})</VisuallyHidden>
    </Anchor>
  );
}
