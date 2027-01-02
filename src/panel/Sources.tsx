import { List, Modal, Stack, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatUpdate } from '../i18n/format.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';

const TEXTS = ['specialty', 'other', 'excluded', 'stats', 'walk'] as const;
const USED = [
  'doh',
  'nys',
  'osm',
  'google',
  'overture',
  'mta',
  'pluto',
  'acs',
  'census',
  'jobs',
  'storefronts',
  'sales',
  'pedestrians',
] as const;

export function Sources() {
  const { t } = useTranslation();
  const { meta, borough } = useModel();
  const language = useStore((s) => s.language);
  const opened = useStore((s) => s.dialog === 'sources');
  const close = useStore((s) => s.close);
  return (
    <Modal
      opened={opened}
      onClose={close}
      size="lg"
      title={t('sources.title')}
      closeButtonProps={{ 'aria-label': t('common.close') }}
    >
      <Stack gap="sm">
        <Text fw={600}>
          {t('sources.monthly')}{' '}
          {t('footer.updated', { date: formatUpdate(meta.updatedAt, language) })}
        </Text>
        <Title order={3} size="h4">
          {t('sources.how')}
        </Title>
        <Text>{t(`sources.area.${borough}`)}</Text>
        {TEXTS.map((x) => (
          <Text key={x}>{t(`sources.${x}`)}</Text>
        ))}
        <Title order={3} size="h4">
          {t('sources.used')}
        </Title>
        <List spacing={4}>
          {USED.map((x) => (
            <List.Item key={x}>
              {t(x === 'google' && borough !== 'manhattan' ? 'sources.web' : `sources.${x}`)}
            </List.Item>
          ))}
        </List>
        <Text size="sm">{t('sources.license')}</Text>
        <Text size="sm">{t('sources.privacy')}</Text>
      </Stack>
    </Modal>
  );
}
