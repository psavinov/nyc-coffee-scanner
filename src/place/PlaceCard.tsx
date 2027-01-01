import { Badge, Button, Group, Modal, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Place } from '../data/types.ts';
import { NotesSection } from '../notes/NotesSection.tsx';
import { useNotes } from '../notes/store.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { ExternalLink } from '../ui/ExternalLink.tsx';
import { mapsUrl, shortDomain } from './links.ts';
import { PlaceIcon } from './PlaceIcon.tsx';
import { SidePanel } from './SidePanel.tsx';

export function PlaceCard({ place, isPhone }: { place: Place; isPhone: boolean }) {
  const { t } = useTranslation();
  const block = useModel().blockById.get(place.blockId)!;
  const close = useStore((s) => s.close);
  const openBlock = useStore((s) => s.openBlock);
  const setDraft = useNotes((s) => s.setDraft);
  const [asking, setAsking] = useState(false);

  const requestClose = () => {
    if (useNotes.getState().drafts[place.id]?.trim()) setAsking(true);
    else {
      setDraft(place.id, null);
      close();
    }
  };

  return (
    <SidePanel itemKey={place.id} title={place.name} isPhone={isPhone} onClose={requestClose}>
      <Stack gap="sm">
        <Group gap="xs" wrap="nowrap">
          <PlaceIcon type={place.type} size={28} />
          <Text>{t(`type.${place.type}`)}</Text>
          {place.isHotel && <Badge variant="default">{t('place.hotel')}</Badge>}
        </Group>
        <dl className="facts">
          <div>
            <dt>{t('place.address')}</dt>
            <dd>
              <Text>{place.address ?? t('block.near', { street: block.streets.south })}</Text>
              <ExternalLink href={mapsUrl(place, block)}>{t('place.maps')}</ExternalLink>
            </dd>
          </div>
          {place.website && (
            <div>
              <dt>{t('place.website')}</dt>
              <dd>
                <ExternalLink href={place.website}>{shortDomain(place.website)}</ExternalLink>
              </dd>
            </div>
          )}
        </dl>
        <NotesSection place={place} />
        <Button
          variant="subtle"
          size="compact-sm"
          w="fit-content"
          onClick={() => openBlock(block.id)}
        >
          {t('place.block')}
        </Button>
      </Stack>
      <Modal
        opened={asking}
        onClose={() => setAsking(false)}
        withCloseButton={false}
        centered
        title={t('notes.discard')}
      >
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setAsking(false)} data-autofocus>
            {t('notes.discardNo')}
          </Button>
          <Button
            color="red.8"
            onClick={() => {
              setDraft(place.id, null);
              close();
            }}
          >
            {t('notes.discardYes')}
          </Button>
        </Group>
      </Modal>
    </SidePanel>
  );
}
