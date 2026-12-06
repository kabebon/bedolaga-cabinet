import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ChartBarIcon, CheckIcon, ChevronRightIcon, CloseIcon, XIcon } from '@/components/icons';
import { tariffComparisonApi, type ComparisonCell } from '@/api/tariffComparison';

interface TariffComparisonTableProps {
  /** Тарифы, которые сейчас на экране выбора. Чужие колонки не показываем. */
  tariffIds: number[];
  /** Текущий тариф пользователя: колонка первая, выделена, по умолчанию открыта на мобиле. */
  currentTariffId?: number;
}

function cellKey(cell: ComparisonCell | undefined): string {
  if (!cell || cell.kind === 'empty') return 'empty';
  if (cell.kind === 'text') return `text:${cell.text}`;
  return cell.kind;
}

function CellView({ cell, size = 'md' }: { cell: ComparisonCell | undefined; size?: 'md' | 'sm' }) {
  const iconSize = size === 'sm' ? 'h-5 w-5' : 'h-7 w-7';
  const icon = size === 'sm' ? 'h-3 w-3' : 'h-4 w-4';
  if (!cell || cell.kind === 'empty') {
    return <span className="text-dark-500">—</span>;
  }
  if (cell.kind === 'yes') {
    return (
      <span
        className={`inline-flex ${iconSize} items-center justify-center rounded-full bg-success-500/15 text-success-400`}
      >
        <CheckIcon className={icon} />
      </span>
    );
  }
  if (cell.kind === 'no') {
    return (
      <span
        className={`inline-flex ${iconSize} items-center justify-center rounded-full bg-dark-700/80 text-dark-500`}
      >
        <XIcon className={icon} />
      </span>
    );
  }
  return <span className="font-medium text-dark-100">{cell.text}</span>;
}

/**
 * Витрина отличий тарифов. Факты (трафик, устройства, серверы, цена) и строки
 * +/- приходят с бэкенда; здесь только раскладка по тем тарифам, которые
 * человек сейчас выбирает. На десктопе — таблица сразу, на мобильных —
 * строка-приглашение «Сравнение тарифов», по нажатию таблица разворачивается
 * на весь экран: горизонтальный скролл таблицы на узких экранах нечитаем.
 */
export function TariffComparisonTable({ tariffIds, currentTariffId }: TariffComparisonTableProps) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'ru').split('-')[0];
  const idsKey = tariffIds.join(',');
  // Полноэкранный просмотр сравнения на мобильных.
  const [mobileOpen, setMobileOpen] = useState(false);

  // Пока оверлей открыт, страница под ним не должна прокручиваться.
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [mobileOpen]);

  const { data } = useQuery({
    queryKey: ['tariff-comparison', lang],
    queryFn: () => tariffComparisonApi.getPublic(lang),
    enabled: tariffIds.length >= 2,
    staleTime: 60_000,
  });

  const view = useMemo(() => {
    if (!data?.enabled) return null;
    const ordered = [...tariffIds];
    if (currentTariffId !== undefined && ordered.includes(currentTariffId)) {
      ordered.splice(ordered.indexOf(currentTariffId), 1);
      ordered.unshift(currentTariffId);
    }
    const order = new Map(ordered.map((id, index) => [id, index]));
    const columns = data.columns
      .filter((column) => order.has(column.id))
      .sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
    if (columns.length < 2) return null;
    const visible = new Set(columns.map((column) => String(column.id)));
    const rows = data.rows.map((row) => {
      const cells = columns.map((column) => row.cells[String(column.id)]);
      const distinct = new Set(cells.map((cell) => cellKey(cell)));
      return {
        ...row,
        differs: distinct.size > 1,
        cells: Object.fromEntries(
          Object.entries(row.cells).filter(([tariffId]) => visible.has(tariffId)),
        ),
      };
    });
    const current =
      currentTariffId !== undefined && visible.has(String(currentTariffId))
        ? currentTariffId
        : undefined;
    return { title: data.title, columns, rows, current };
  }, [data, tariffIds, idsKey, currentTariffId]);

  if (!view) return null;

  const currentBadge = t('subscription.comparisonCurrentBadge', 'Ваш тариф');
  const comparisonTitle = view.title || t('subscription.comparisonTitle', 'Сравнение тарифов');

  const table = (variant: 'inline' | 'fullscreen') => (
    <div className="overflow-x-auto">
      <table
        className={`w-full border-collapse text-sm ${variant === 'inline' ? 'min-w-[36rem]' : 'min-w-[34rem]'}`}
      >
        <thead>
          <tr>
            <th
              className={`sticky left-0 z-10 px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-dark-500 ${
                variant === 'inline' ? 'bg-dark-900' : 'bg-dark-950'
              }`}
            />
            {view.columns.map((column) => {
              const isCurrent = view.current === column.id;
              return (
                <th
                  key={column.id}
                  className={`px-3 py-3 text-center font-semibold ${
                    isCurrent
                      ? 'text-accent-400'
                      : column.is_highlighted
                        ? 'text-warning-300'
                        : 'text-dark-100'
                  }`}
                >
                  {column.name}
                  {variant === 'inline' && isCurrent && (
                    <span className="ml-1 rounded-full border border-accent-500/40 px-1.5 py-0.5 align-middle text-[10px] font-normal text-accent-400/90">
                      {currentBadge}
                    </span>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {view.rows.map((row) => (
            <tr key={row.id} className="border-t border-dark-800">
              <th
                className={`sticky left-0 z-10 px-4 py-3 text-left font-medium ${
                  variant === 'inline' ? 'bg-dark-900' : 'bg-dark-950'
                } ${row.differs ? 'text-dark-100' : 'text-dark-400'}`}
              >
                {row.label}
              </th>
              {view.columns.map((column) => (
                <td key={column.id} className="px-3 py-3 text-center align-middle">
                  <div className="flex justify-center">
                    <CellView cell={row.cells[String(column.id)]} />
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <>
      {/* Мобильные: строка-приглашение с иконкой, по нажатию — весь экран. */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-dark-700/80 bg-dark-900/60 px-4 py-3 text-left transition-colors active:bg-dark-800/80 sm:hidden"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-500/15 text-accent-400">
          <ChartBarIcon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-dark-100">{comparisonTitle}</span>
          <span className="mt-0.5 block truncate text-xs text-dark-400">
            {view.columns.map((column) => column.name).join(' · ')}
          </span>
        </span>
        <ChevronRightIcon className="h-4 w-4 shrink-0 text-dark-500" />
      </button>

      {/* Полноэкранный просмотр: вся таблица целиком, крестик в шапке. */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-dark-950 sm:hidden"
          role="dialog"
          aria-modal="true"
        >
          <header className="flex items-center gap-3 border-b border-dark-800 px-4 py-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
              <ChartBarIcon className="h-4 w-4" />
            </span>
            <h2 className="min-w-0 flex-1 truncate text-base font-semibold text-dark-50">
              {comparisonTitle}
            </h2>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label={t('common.close', 'Закрыть')}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-dark-700 text-dark-300"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </header>
          <div className="flex-1 overflow-auto px-2 py-3">
            {view.current !== undefined && (
              <p className="px-2 pb-2 text-xs text-accent-400/90">
                {currentBadge}: {view.columns.find((column) => column.id === view.current)?.name}
              </p>
            )}
            {table('fullscreen')}
          </div>
        </div>
      )}

      {/* Десктоп: полная таблица. */}
      <section className="mb-4 hidden overflow-hidden rounded-2xl border border-dark-700/80 bg-dark-900/60 sm:block">
        <div className="border-b border-dark-700/80 px-4 py-3">
          <h2 className="text-sm font-semibold text-dark-100">{comparisonTitle}</h2>
        </div>
        {table('inline')}
      </section>
    </>
  );
}
