import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** A character's or location's images; any tap opens the reference images sheet. */
export function GalleryStrip({ title, images, onOpen }: { title: string; images: string[]; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
      {images.map((url, index) => (
        <button
          key={url}
          type="button"
          onClick={onOpen}
          aria-label={t('images.slot', { n: index + 1 })}
          className="h-32 flex-shrink-0 overflow-hidden rounded-2xl border-none bg-white/[0.05] p-0 active:opacity-80"
        >
          <img src={url} alt={`${title} ${index + 1}`} referrerPolicy="no-referrer" className="aspect-square h-full object-cover" />
        </button>
      ))}
      <button
        type="button"
        onClick={onOpen}
        className="flex aspect-square h-32 flex-shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl border-none bg-white/[0.05] text-subhead text-white/60 active:bg-white/10 md:hover:bg-white/[0.08]"
      >
        <Plus className="h-6 w-6" />
        {t('common.add')}
      </button>
    </div>
  );
}
