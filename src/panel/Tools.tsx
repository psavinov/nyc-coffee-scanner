import { NativeSelect, Stack, Switch } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { LANGUAGES, useStore, type Language, type Theme } from '../state/store.ts';
import { useTheme } from '../ui/Providers.tsx';

/** Languages are always written in their own language. Windows shows flags as letters, so the name is needed. */
const LANGUAGE_NAMES: Record<Language, string> = {
  en: '🇺🇸 English',
  ru: '🇷🇺 Русский',
  es: '🇪🇸 Español',
};

export function LanguageSelect() {
  const { t } = useTranslation();
  const language = useStore((s) => s.language);
  const setLanguage = useStore((s) => s.setLanguage);
  return (
    <NativeSelect
      label={t('tools.language')}
      value={language}
      onChange={(e) => setLanguage(e.currentTarget.value as Language)}
      data={LANGUAGES.map((value) => ({ value, label: LANGUAGE_NAMES[value] }))}
    />
  );
}

export function ThemeSelect() {
  const { t } = useTranslation();
  const theme = useTheme();
  const setTheme = useStore((s) => s.setTheme);
  return (
    <NativeSelect
      label={t('tools.theme')}
      value={theme}
      onChange={(e) => setTheme(e.currentTarget.value as Theme)}
      data={[
        { value: 'light', label: `☀️ ${t('tools.light')}` },
        { value: 'dark', label: `🌙 ${t('tools.dark')}` },
      ]}
    />
  );
}

export function VisibilitySwitches() {
  const { t } = useTranslation();
  const { showOverlays, showPlaces, setShowOverlays, setShowPlaces } = useStore();
  return (
    <Stack gap="xs">
      <Switch
        label={t('tools.overlays')}
        checked={showOverlays}
        onChange={(e) => setShowOverlays(e.currentTarget.checked)}
      />
      <Switch
        label={t('tools.places')}
        description={showPlaces ? undefined : t('tools.placesHint')}
        checked={showPlaces}
        onChange={(e) => setShowPlaces(e.currentTarget.checked)}
      />
    </Stack>
  );
}
