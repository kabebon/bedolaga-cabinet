import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { CheckIcon, XIcon } from '@/components/icons';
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
 * человек сейчас выбирает. На десктопе — таблица, на мобильных — чипы тарифов
 * и список характеристик выбранного: горизонтальный скролл таблицы на узких
 * экранах нечитаем.
 */
export function TariffComparisonTable({ tariffIds, currentTariffId }: TariffComparisonTableProps) {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language || 'ru').split('-')[0];
  const idsKey = tariffIds.join(',');
  // Выбранный тариф на мобильных; null = авто (текущий, иначе первый).
  const [pickedId, setPickedId] = useState<number | null>(null);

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
  const activeId =
    pickedId !== null && view.columns.some((column) => column.id === pickedId)
      ? pickedId
      : (view.current ?? view.columns[0]?.id);

  return (
    <>
      {/* Мобильные: чипы тарифов + характеристики выбранного. */}
      <section className="mb-4 rounded-2xl border border-dark-700/80 bg-dark-900/60 sm:hidden">
        <div className="border-b border-dark-700/80 px-4 py-3">
          <h2 className="text-sm font-semibold text-dark-100">
            {view.title || t('subscription.comparisonTitle', 'Сравнение тарифов')}
          </h2>
        </div>
        <div className="px-4 pb-4 pt-3">
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {view.columns.map((column) => {
              const isCurrent = view.current === column.id;
              const isActive = activeId === column.id;
              return (
                <button
                  key={column.id}
                  type="button"
                  onClick={() => setPickedId(column.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'border-accent-500 bg-accent-500/15 text-accent-400'
                      : isCurrent
                        ? 'border-accent-500/40 text-accent-400/80'
                        : 'border-dark-700 text-dark-400'
                  }`}
                >
                  {column.name}
                  {isCurrent && <span className="ml-1 text-[10px]">•</span>}
                </button>
              );
            })}
          </div>
          <dl className="mt-2">
            {view.rows.map((row) => {
              const cell = row.cells[String(activeId)];
              return (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 border-t border-dark-800 py-2.5"
                >
                  <dt
                    className={`text-xs ${row.differs ? 'font-medium text-dark-100' : 'text-dark-500'}`}
                  >
                    {row.label}
                  </dt>
                  <dd className="shrink-0 text-right text-sm">
                    <CellView cell={cell} size="sm" />
                  </dd>
                </div>
              );
            })}
          </dl>
          {view.current !== undefined && (
            <p className="mt-2 text-[11px] text-accent-400/80">
              {currentBadge}: {view.columns.find((column) => column.id === view.current)?.name}
            </p>
          )}
        </div>
      </section>

      {/* Десктоп: полная таблица. */}
      <section className="mb-4 hidden overflow-hidden rounded-2xl border border-dark-700/80 bg-dark-900/60 sm:block">
        <div className="border-b border-dark-700/80 px-4 py-3">
          <h2 className="text-sm font-semibold text-dark-100">
            {view.title || t('subscription.comparisonTitle', 'Сравнение тарифов')}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-10 bg-dark-900 px-4 py-3 text-left text-xs font-medium uppercase tracking-wide text-dark-500" />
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
                      {isCurrent && (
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
                    className={`sticky left-0 z-10 bg-dark-900 px-4 py-3 text-left font-medium ${
                      row.differs ? 'text-dark-100' : 'text-dark-400'
                    }`}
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
      </section>
    </>
  );
}
