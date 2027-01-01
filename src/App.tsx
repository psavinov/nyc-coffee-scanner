import { Alert, Button, Center, Loader, Stack, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { loadModel } from './data/load.ts';
import type { Model } from './data/model.ts';
import { APP_NAME } from './name.ts';
import { Scanner } from './Scanner.tsx';
import { ModelContext } from './state/context.ts';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { Providers } from './ui/Providers.tsx';

type State = { kind: 'loading' } | { kind: 'failed' } | { kind: 'ready'; model: Model };

function Content() {
  const { t } = useTranslation();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ kind: 'loading' });

  useEffect(() => {
    let current = true;
    loadModel().then(
      (model) => current && setState({ kind: 'ready', model }),
      () => current && setState({ kind: 'failed' }),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  if (state.kind === 'ready')
    return (
      <ModelContext value={state.model}>
        <Scanner />
      </ModelContext>
    );
  return (
    <Center component="main" h="100dvh" p="md">
      {state.kind === 'loading' ? (
        <Stack align="center">
          <Title order={1} size="h3">
            {APP_NAME}
          </Title>
          <Stack align="center" role="status">
            <Loader />
            <Text>{t('common.loading')}</Text>
          </Stack>
        </Stack>
      ) : (
        <Alert color="red" role="alert" title={t('common.loadFailed')}>
          <Button
            mt="sm"
            onClick={() => {
              setState({ kind: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            {t('common.retry')}
          </Button>
        </Alert>
      )}
    </Center>
  );
}

export function App() {
  return (
    <Providers>
      <ErrorBoundary>
        <Content />
      </ErrorBoundary>
    </Providers>
  );
}
