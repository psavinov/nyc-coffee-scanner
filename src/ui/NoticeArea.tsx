import { CloseButton, Group, Paper, Text } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotice } from './notice.ts';

const SECONDS = 8;

export function NoticeArea() {
  const { t } = useTranslation();
  const { notice, hide } = useNotice();
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!notice || paused) return;
    const timer = setTimeout(hide, SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [notice, paused, hide]);

  return (
    <section className="notice-area" aria-label={t('common.notifications')}>
      <div role="status">
        {notice && (
          <Paper
            key={notice.id}
            className="notice"
            shadow="lg"
            radius="md"
            withBorder
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
          >
            <Group gap="xs" wrap="nowrap">
              <Text size="sm">{notice.text}</Text>
              <CloseButton
                aria-label={t('common.close')}
                onClick={() => {
                  setPaused(false);
                  hide();
                }}
              />
            </Group>
          </Paper>
        )}
      </div>
    </section>
  );
}
