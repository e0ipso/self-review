import { useLocalization } from '../localization/LocalizationContext';

/** A chapter's display name and reason. The implicit chapter's are fixed and localized. */
export function useChapterText(chapter: { name: string; rationale?: string; implicit: boolean }) {
  const { t } = useLocalization();
  return chapter.implicit
    ? {
        name: t('Everything else'),
        rationale: chapter.rationale ?? t('Changes the guide did not place in a chapter.'),
      }
    : { name: chapter.name, rationale: chapter.rationale };
}
