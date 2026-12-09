import { useTranslation } from 'react-i18next';
import type { ToolCall } from '@/types/scriptDoctor';
import { Button } from '../ui/Button';

const count = (value: unknown) => (Array.isArray(value) ? value.length : 0);

/** The Doctor wants to change the project: one sentence, "Appliquer" or "Annuler". */
export function ToolConfirmation({ call, onConfirm, onCancel }: { call: ToolCall; onConfirm: () => void; onCancel: () => void }) {
  const { t } = useTranslation();
  const args = (call.args ?? {}) as Record<string, unknown>;
  const stage = typeof args.stage === 'string' ? t(`stages.${args.stage}.label`, { defaultValue: args.stage }) : '';
  const n = count(args.updates) || count(args.primitives) || count(args.ids);
  const known = ['update_primitives', 'add_primitives', 'delete_primitives', 'restructure_stage', 'execute_multi_stage_fix', 'sync_metadata'];
  const description = t(`doctor.confirm.${known.includes(call.name) ? call.name : 'other'}`, { count: n, stage });

  return (
    <div className="mt-4 space-y-3 rounded-2xl bg-white/[0.05] p-4">
      <p className="text-body text-white">{description}</p>
      <div className="flex gap-2">
        <Button size="sm" onClick={onConfirm}>
          {t('doctor.apply')}
        </Button>
        <Button size="sm" variant="plain" onClick={onCancel}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  );
}
