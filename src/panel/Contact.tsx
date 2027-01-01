import { Modal } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useStore } from '../state/store.ts';
import { ExternalLink } from '../ui/ExternalLink.tsx';

const AUTHOR = {
  name: 'Pavel Savinov',
  // Written like this on purpose, against spam.
  email: 'me (at) pavelsavinov.info',
  website: 'https://www.pavelsavinov.info',
};

export function Contact() {
  const { t } = useTranslation();
  const opened = useStore((s) => s.dialog === 'contact');
  const close = useStore((s) => s.close);
  return (
    <Modal
      opened={opened}
      onClose={close}
      centered
      title={t('contact.title')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <dl className="facts">
        <div>
          <dt>{t('contact.author')}</dt>
          <dd>{AUTHOR.name}</dd>
        </div>
        <div>
          <dt>{t('contact.email')}</dt>
          <dd>{AUTHOR.email}</dd>
        </div>
        <div>
          <dt>{t('contact.website')}</dt>
          <dd>
            <ExternalLink href={AUTHOR.website}>{AUTHOR.website}</ExternalLink>
          </dd>
        </div>
      </dl>
    </Modal>
  );
}
