import { Alert, Button, Center } from '@mantine/core';
import { Component, type ReactNode } from 'react';
import { i18n } from '../i18n/index.ts';

/** Shows a message instead of an empty page when a component fails. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Center h="100dvh" p="md">
        <Alert color="red" role="alert" title={i18n.t('common.crashed')}>
          <Button mt="sm" onClick={() => window.location.reload()}>
            {i18n.t('common.retry')}
          </Button>
        </Alert>
      </Center>
    );
  }
}
