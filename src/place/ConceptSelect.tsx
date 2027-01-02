import { NativeSelect } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { CONCEPTS, type Concept } from '../logic/fit.ts';
import { useModel } from '../state/context.ts';
import { useStore } from '../state/store.ts';

/** Puts the blocks that suit an idea for a coffee shop first. Filters decide which blocks are in the list. */
export function ConceptSelect() {
  const { t } = useTranslation();
  const { borough } = useModel();
  const concept = useStore((s) => s.concept);
  const setConcept = useStore((s) => s.setConcept);
  return (
    <NativeSelect
      label={t('fit.label')}
      description={
        concept &&
        `${t(`fit.how.${concept}`)} ${t('fit.how', { borough: t(`borough.${borough}`) })}`
      }
      inputWrapperOrder={['label', 'input', 'description']}
      value={concept ?? ''}
      onChange={(e) => setConcept((e.currentTarget.value || null) as Concept | null)}
      data={[
        { value: '', label: t('fit.none') },
        ...CONCEPTS.map((value) => ({ value, label: t(`fit.${value}`) })),
      ]}
    />
  );
}
