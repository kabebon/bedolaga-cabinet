import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { autopayNoticeApi } from '@/api/autopayNotice';
import { AdminBackButton } from '@/components/admin';
import { useNotify } from '@/platform';
import { getApiErrorMessage } from '@/utils/api-error';

export default function AdminAutopayNotice() {
  const { t } = useTranslation();
  const notify = useNotify();
  const queryClient = useQueryClient();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-autopay-notice'],
    queryFn: () => autopayNoticeApi.get(),
  });

  const [template, setTemplate] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!data || loaded) return;
    setTemplate(data.template);
    setLoaded(true);
  }, [data, loaded]);

  const save = useMutation({
    mutationFn: () => autopayNoticeApi.save(template.trim()),
    onSuccess: (saved) => {
      queryClient.setQueryData(['admin-autopay-notice'], saved);
      setTemplate(saved.template);
      notify.success(t('admin.autopayNotice.saved'));
    },
    onError: (error) => {
      notify.error(getApiErrorMessage(error, t('admin.autopayNotice.saveError')));
    },
  });

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center gap-3">
        <AdminBackButton to="/admin" />
        <div>
          <h1 className="text-xl font-bold text-dark-100">{t('admin.autopayNotice.title')}</h1>
          <p className="text-sm text-dark-400">{t('admin.autopayNotice.subtitle')}</p>
        </div>
      </div>

      {isLoading && <p className="text-sm text-dark-400">{t('common.loading')}</p>}
      {isError && <p className="text-sm text-error-400">{t('common.error')}</p>}

      {data && (
        <div className="space-y-4 rounded-2xl border border-dark-700 bg-dark-900/60 p-4">
          <label className="block">
            <span className="block font-medium text-dark-100">
              {t('admin.autopayNotice.templateLabel')}
            </span>
            <span className="mt-1 block text-sm text-dark-400">
              {t('admin.autopayNotice.hint')}
            </span>
          </label>
          <textarea
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            rows={8}
            maxLength={4000}
            spellCheck={false}
            className="w-full resize-y rounded-xl border border-dark-700 bg-dark-900 p-3 font-mono text-sm text-dark-100 placeholder:text-dark-600 focus:border-accent-500 focus:outline-none"
            placeholder={t('admin.autopayNotice.textPlaceholder')}
          />
          <p className="text-xs text-dark-500">{t('admin.autopayNotice.placeholders')}</p>
          <p className="text-xs text-dark-500">{t('admin.autopayNotice.emptyHint')}</p>
          <button
            type="button"
            onClick={() => save.mutate()}
            disabled={save.isPending || template.trim() === (data.template ?? '')}
            className="rounded-xl bg-accent-500 px-6 py-2 text-sm font-medium text-on-accent transition-colors hover:bg-accent-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {t('admin.autopayNotice.save')}
          </button>
        </div>
      )}
    </div>
  );
}
