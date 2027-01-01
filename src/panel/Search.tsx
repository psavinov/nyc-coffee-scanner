import { CloseButton, Combobox, Group, Text, TextInput, useCombobox } from '@mantine/core';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { isVisible } from '../logic/blocks.ts';
import { createSearchIndex, search } from '../logic/search.ts';
import { PlaceIcon } from '../place/PlaceIcon.tsx';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { useNotice } from '../ui/notice.ts';

/** Searches all places, whatever the filters are. */
export function Search({ onChoose }: { onChoose: () => void }) {
  const { t } = useTranslation();
  const model = useModel();
  const index = useMemo(() => createSearchIndex(model.places), [model]);
  const openPlace = useStore((s) => s.openPlace);
  const show = useNotice((s) => s.show);
  const [text, setText] = useState('');
  const combobox = useCombobox({ onDropdownClose: () => combobox.resetSelectedOption() });
  const found = useMemo(() => search(index, text), [index, text]);

  const choose = (id: string) => {
    const place = model.placeById.get(id)!;
    setText(place.name);
    combobox.closeDropdown();
    onChoose();
    openPlace(id);
    if (!isVisible(model, useStore.getState().filters, place)) show(t('search.hidden'));
  };

  return (
    <Combobox store={combobox} onOptionSubmit={choose} shadow="md" withinPortal={false}>
      <Combobox.Target withExpandedAttribute>
        <TextInput
          label={t('search.label')}
          value={text}
          // Mantine adds aria-controls and aria-expanded.
          // oxlint-disable-next-line jsx-a11y/role-has-required-aria-props
          role="combobox"
          aria-autocomplete="list"
          autoComplete="off"
          onChange={(e) => {
            setText(e.currentTarget.value);
            combobox.openDropdown();
            combobox.updateSelectedOptionIndex();
          }}
          onClick={() => text && combobox.openDropdown()}
          onBlur={() => combobox.closeDropdown()}
          rightSection={
            text && (
              <CloseButton
                size="sm"
                aria-label={t('search.clear')}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setText('');
                  combobox.closeDropdown();
                }}
              />
            )
          }
        />
      </Combobox.Target>
      <Combobox.Dropdown hidden={!text.trim()}>
        <Combobox.Options aria-label={t('search.label')}>
          {found.map((p) => (
            <Combobox.Option value={p.id} key={p.id}>
              <Group gap="xs" wrap="nowrap">
                <PlaceIcon type={p.type} />
                <span>
                  <Text span size="sm" display="block">
                    {p.name}
                  </Text>
                  <Text span size="xs" display="block" className="option-note">
                    {p.address}
                  </Text>
                </span>
              </Group>
            </Combobox.Option>
          ))}
          {!found.length && <Combobox.Empty>{t('search.empty')}</Combobox.Empty>}
        </Combobox.Options>
      </Combobox.Dropdown>
    </Combobox>
  );
}
