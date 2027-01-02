import { Button, createTheme, MantineProvider, type MantineColorsTuple } from '@mantine/core';
import { useColorScheme } from '@mantine/hooks';
import { useEffect, type ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { applyLanguage, i18n } from '../i18n/index.ts';
import { useStore, type Theme } from '../state/store.ts';

const coffee: MantineColorsTuple = [
  '#fbf5ef',
  '#f0e4d8',
  '#e2c8ae',
  '#d8b48f',
  '#cc9a66',
  '#a9713a',
  '#8f5b2b',
  '#744820',
  '#573619',
  '#3f2611',
];

const theme = createTheme({
  primaryColor: 'coffee',
  primaryShade: { light: 7, dark: 4 },
  autoContrast: true,
  colors: { coffee },
  defaultRadius: 'md',
  respectReducedMotion: true,
  // Named, so that app.css finds it.
  components: { Button: Button.extend({ defaultProps: { variant: 'filled' } }) },
});

/** The chosen theme, or the one of the system. */
export function useTheme(): Theme {
  const system = useColorScheme('light', { getInitialValueInEffect: false });
  return useStore((s) => s.theme) ?? system;
}

export function Providers({ children }: { children: ReactNode }) {
  const scheme = useTheme();
  const language = useStore((s) => s.language);
  useEffect(() => applyLanguage(language), [language]);
  return (
    <I18nextProvider i18n={i18n}>
      <MantineProvider
        theme={theme}
        forceColorScheme={scheme}
        // Without animations in tests.
        env={import.meta.env.MODE === 'test' ? 'test' : 'default'}
      >
        {children}
      </MantineProvider>
    </I18nextProvider>
  );
}
