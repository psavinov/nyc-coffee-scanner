import { ActionIcon, Button, FocusTrap, Group, Stack, Text, Title } from '@mantine/core';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { APP_NAME } from '../name.ts';
import { formatUpdate } from '../i18n/format.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';
import { useEscape } from '../ui/useEscape.ts';
import {
  ClearFilters,
  FoundBlocks,
  HighlightSwitches,
  NeighbourhoodFilter,
  StatFilters,
  TypeFilter,
} from './Filters.tsx';
import { BoroughSwitch } from './BoroughSwitch.tsx';
import { Search } from './Search.tsx';
import { LanguageSelect, ThemeSelect, VisibilitySwitches } from './Tools.tsx';

interface Props {
  open: boolean;
  isPhone: boolean;
  onChange: (open: boolean) => void;
}

const MenuIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);
const CloseIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export function Menu({ open, isPhone, onChange }: Props) {
  const { t } = useTranslation();
  const button = useRef<HTMLButtonElement>(null);
  const changed = useRef(false);
  const hasWindow = useStore((s) => s.dialog !== null);

  // The button moves when the menu opens or closes, and the focus stays on it.
  useEffect(() => {
    if (changed.current) button.current?.focus();
    changed.current = false;
  }, [open]);
  const change = (next: boolean) => {
    changed.current = true;
    onChange(next);
  };

  useEscape(isPhone && open, () => change(false));

  const toggle = (
    <ActionIcon
      ref={button}
      data-menu-button
      size={44}
      variant="subtle"
      aria-label={open ? t('menu.close') : t('menu.open')}
      aria-expanded={open}
      aria-controls={open ? 'menu' : undefined}
      onClick={() => change(!open)}
    >
      {open ? <CloseIcon /> : <MenuIcon />}
    </ActionIcon>
  );

  if (!open)
    return (
      <header className="bar" inert={hasWindow}>
        {toggle}
        <Title order={1} className="app-name">
          {APP_NAME}
        </Title>
      </header>
    );
  return (
    <>
      {isPhone && (
        <div
          className="backdrop"
          data-testid="menu-backdrop"
          aria-hidden="true"
          onClick={() => change(false)}
        />
      )}
      <FocusTrap active={isPhone}>
        <nav id="menu" className="menu" aria-label={t('menu.label')}>
          <div className="menu-head">
            <Title order={1} className="app-name">
              {APP_NAME}
            </Title>
            {toggle}
          </div>
          <MenuContent onLeave={() => isPhone && onChange(false)} />
        </nav>
      </FocusTrap>
    </>
  );
}

function MenuContent({ onLeave }: { onLeave: () => void }) {
  const { t } = useTranslation();
  const { meta, borough } = useModel();
  const language = useStore((s) => s.language);
  const openDialog = useStore((s) => s.openDialog);
  return (
    <>
      <div className="menu-body">
        <Stack gap="md">
          <BoroughSwitch />
          {/* Starts empty in the other borough. */}
          <Search key={borough} onChoose={onLeave} />
          <section aria-labelledby="filters-title">
            <Title order={2} size="h4" id="filters-title" mb="xs">
              {t('filters.title')}
            </Title>
            <Stack gap="md">
              <TypeFilter />
              <NeighbourhoodFilter />
              <HighlightSwitches />
              <StatFilters />
              <FoundBlocks />
            </Stack>
          </section>
          <section aria-labelledby="tools-title">
            <Title order={2} size="h4" id="tools-title" mb="xs">
              {t('tools.title')}
            </Title>
            <Stack gap="md">
              <VisibilitySwitches />
              <Group grow align="flex-start">
                <LanguageSelect />
                <ThemeSelect />
              </Group>
              {/* Two equal columns, the same as the language and the theme above. */}
              <Group grow>
                <Button variant="default" size="sm" px={4} onClick={() => openDialog('blocks')}>
                  {t('blocks.open')}
                </Button>
                <Button variant="default" size="sm" px={4} onClick={() => openDialog('notes')}>
                  {t('notes.mine')}
                </Button>
              </Group>
            </Stack>
          </section>
        </Stack>
      </div>
      <div className="menu-foot">
        <ClearFilters />
        <Group grow gap="md" mt="sm">
          <Button variant="outline" size="sm" onClick={() => openDialog('contact')}>
            {t('contact.title')}
          </Button>
          <Button variant="outline" size="sm" onClick={() => openDialog('sources')}>
            {t('sources.title')}
          </Button>
        </Group>
        <Text size="xs" mt="xs" c="var(--muted)">
          <time dateTime={meta.updatedAt}>
            {t('footer.updated', { date: formatUpdate(meta.updatedAt, language) })}
          </time>
        </Text>
      </div>
    </>
  );
}
