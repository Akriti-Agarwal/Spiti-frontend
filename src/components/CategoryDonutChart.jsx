import { useMemo, useState } from "react";
import { LuChartPie } from "react-icons/lu";
import { CATEGORY_MAP, EXPENSE_CATEGORIES, formatInr } from "../utils/expenseUtils";

const RADIUS = 54;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Compact category-wise donut chart driven strictly by backend aggregated totals
 * (`GET /api/trips/{tripId}/expenses/summary`).
 */
function CategoryDonutChart({ analytics, loading = false }) {
    const [hoveredCategoryId, setHoveredCategoryId] = useState(null);

    const totalSpent = Number(analytics?.totalSpent || 0);

    const segments = useMemo(() => {
        const backendList = Array.isArray(analytics?.categories)
            ? analytics.categories
            : [];
        const byId = new Map(backendList.map((c) => [c.categoryId, c]));

        const enriched = EXPENSE_CATEGORIES.map((meta) => {
            const raw = byId.get(meta.id);
            const totalAmount = Number(raw?.totalAmount || 0);
            const percentage = Number(
                raw?.percentage !== undefined
                    ? raw.percentage
                    : totalSpent > 0
                    ? (totalAmount * 100) / totalSpent
                    : 0
            );
            return {
                categoryId: meta.id,
                categoryName: raw?.categoryName || meta.name,
                shortName: meta.shortName,
                color: meta.color,
                totalAmount,
                percentage,
            };
        });

        const { items: withArcs } = enriched.reduce(
            (acc, seg) => {
                const fraction = totalSpent > 0 ? seg.totalAmount / totalSpent : 0;
                const dashLength = fraction * CIRCUMFERENCE;
                const offset = -acc.accumulated;
                return {
                    accumulated: acc.accumulated + dashLength,
                    items: [
                        ...acc.items,
                        {
                            ...seg,
                            fraction,
                            dashLength,
                            offset,
                        },
                    ],
                };
            },
            { accumulated: 0, items: [] }
        );

        return withArcs;
    }, [analytics, totalSpent]);

    const activeSegment = useMemo(
        () =>
            segments.find((s) => s.categoryId === hoveredCategoryId) || null,
        [segments, hoveredCategoryId]
    );

    if (loading) {
        return (
            <div className="ts-exp-chart-card">
                <div className="ts-exp-chart-head">
                    <h3>Category Breakdown</h3>
                    <span>Trip totals</span>
                </div>
                <div className="ts-skeleton" style={{ height: 148, borderRadius: 12 }} />
            </div>
        );
    }

    return (
        <div className="ts-exp-chart-card">
            <div className="ts-exp-chart-head">
                <div>
                    <h3>Spending by Category</h3>
                    <span>Trip totals across all expenses</span>
                </div>
            </div>

            {totalSpent <= 0 ? (
                <div className="ts-exp-chart-empty">
                    <LuChartPie size={24} />
                    <p>No trip expenses recorded yet.</p>
                    <span>Add an expense to see category breakdown.</span>
                </div>
            ) : (
                <div className="ts-exp-chart-content">
                    <div className="ts-exp-donut-wrap">
                        <svg
                            viewBox="0 0 140 140"
                            className="ts-exp-donut-svg"
                            role="img"
                            aria-label="Category-wise trip expenditure donut chart"
                        >
                            <circle
                                cx="70"
                                cy="70"
                                r={RADIUS}
                                fill="none"
                                stroke="#edf1f0"
                                strokeWidth="18"
                            />
                            <g transform="rotate(-90 70 70)">
                                {segments
                                    .filter((s) => s.totalAmount > 0)
                                    .map((seg) => {
                                        const isHovered =
                                            hoveredCategoryId === seg.categoryId;
                                        return (
                                            <circle
                                                key={seg.categoryId}
                                                cx="70"
                                                cy="70"
                                                r={RADIUS}
                                                fill="none"
                                                stroke={seg.color}
                                                strokeWidth={isHovered ? 21 : 18}
                                                strokeDasharray={`${seg.dashLength} ${CIRCUMFERENCE}`}
                                                strokeDashoffset={seg.offset}
                                                className="ts-exp-donut-arc"
                                                tabIndex={0}
                                                aria-label={`${seg.categoryName}: ${formatInr(
                                                    seg.totalAmount
                                                )} (${seg.percentage.toFixed(1)}%)`}
                                                onMouseEnter={() =>
                                                    setHoveredCategoryId(seg.categoryId)
                                                }
                                                onMouseLeave={() =>
                                                    setHoveredCategoryId(null)
                                                }
                                                onFocus={() =>
                                                    setHoveredCategoryId(seg.categoryId)
                                                }
                                                onBlur={() =>
                                                    setHoveredCategoryId(null)
                                                }
                                            />
                                        );
                                    })}
                            </g>
                        </svg>

                        <div className="ts-exp-donut-center">
                            <span>{activeSegment ? activeSegment.shortName : "Total"}</span>
                            <strong>
                                {formatInr(
                                    activeSegment
                                        ? activeSegment.totalAmount
                                        : totalSpent
                                )}
                            </strong>
                            {activeSegment && (
                                <small>{activeSegment.percentage.toFixed(1)}%</small>
                            )}
                        </div>

                        {activeSegment && (
                            <div className="ts-exp-chart-tooltip" role="status">
                                <span
                                    className="ts-exp-dot"
                                    style={{
                                        background:
                                            CATEGORY_MAP[activeSegment.categoryId]?.color ||
                                            activeSegment.color,
                                    }}
                                />
                                <div>
                                    <strong>{activeSegment.categoryName}</strong>
                                    <span>
                                        {formatInr(activeSegment.totalAmount)} (
                                        {activeSegment.percentage.toFixed(1)}%)
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>

                    <ul className="ts-exp-chart-legend">
                        {segments.map((seg) => (
                            <li
                                key={seg.categoryId}
                                className={`ts-exp-legend-item ${
                                    hoveredCategoryId === seg.categoryId
                                        ? "is-highlighted"
                                        : ""
                                }`}
                                onMouseEnter={() =>
                                    seg.totalAmount > 0 &&
                                    setHoveredCategoryId(seg.categoryId)
                                }
                                onMouseLeave={() => setHoveredCategoryId(null)}
                            >
                                <span
                                    className="ts-exp-dot"
                                    style={{ background: seg.color }}
                                />
                                <span className="ts-exp-legend-name">
                                    {seg.shortName}
                                </span>
                                <span className="ts-exp-legend-pct">
                                    {seg.percentage.toFixed(0)}%
                                </span>
                                <span className="ts-exp-legend-val">
                                    {formatInr(seg.totalAmount)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
}

export default CategoryDonutChart;
