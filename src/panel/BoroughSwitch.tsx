import { SegmentedControl, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { BOROUGHS, type Borough } from '../data/boroughs.ts';
import { useStore } from '../state/store.ts';

/** Search, filters, lists and the map work in one borough at a time. */
export function BoroughSwitch() {
  const { t } = useTranslation();
  const borough = useStore((s) => s.borough);
  const setBorough = useStore((s) => s.setBorough);
  return (
    <div>
      <Text size="sm" fw={500} mb={4} id="borough-label">
        {t('borough.label')}
      </Text>
      <SegmentedControl
        fullWidth
        aria-labelledby="borough-label"
        value={borough}
        onChange={(v) => setBorough(v as Borough)}
        data={BOROUGHS.map((b) => ({ value: b, label: t(`borough.${b}`) }))}
      />
    </div>
  );
}
