import { useMemo, useState } from "react";
import {
    LuArrowDownLeft,
    LuArrowRight,
    LuArrowUpRight,
    LuCheck,
    LuCircleAlert,
    LuClock,
    LuHandshake,
    LuPlus,
    LuReceipt,
    LuRefreshCw,
    LuScale,
    LuShieldCheck,
    LuUsers,
    LuWallet,
    LuX,
} from "react-icons/lu";
import CategoryIcon from "./CategoryIcon";
import CategoryDonutChart from "./CategoryDonutChart";
import ExpenseFormModal from "./ExpenseFormModal";
import ExpenseDetailsModal from "./ExpenseDetailsModal";
import SettlementFormModal from "./SettlementFormModal";
import {
    confirmTripSettlement,
    createTripExpense,
    deleteTripExpense,
    fetchTripExpenseById,
    recordTripSettlement,
    rejectTripSettlement,
    updateTripExpense,
} from "../api/expenses";
import { extractApiErrorMessage } from "../api/trips";
import { CATEGORY_MAP, EXPENSE_CATEGORIES, formatInr } from "../utils/expenseUtils";
import "./TripExpensesSection.css";

const FILTER_OPTIONS = [
    { id: "ALL", label: "All Expenses" },
    { id: "PAID_BY_ME", label: "Paid by Me" },
    { id: "INVOLVING_ME", label: "Involving Me" },
    { id: "PENDING_SETTLEMENT", label: "Pending Settlement" },
];

const PAYMENT_LABELS = {
    CASH: "Cash",
    UPI: "UPI",
    BANK_TRANSFER: "Bank Transfer",
    OTHER: "Other",
};

const formatDate = (val) => {
    if (!val) return "TBD";
    const match = typeof val === "string" && val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    const d = match
        ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
        : new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    return d.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
    });
};

function TripExpensesSection({
    tripId,
    currentUserId,
    isTripAdmin = false,
    expenseMembers = [],
    tripMembers = [],
    expenses = [],
    summaryMe = null,
    analytics = null,
    balances = null,
    settlements = [],
    loading = false,
    error = "",
    onRefreshExpenses,
    onToast,
    onSessionEvent,
    onAuthExpired,
}) {
    const [filterMode, setFilterMode] = useState("ALL");
    const [categoryFilter, setCategoryFilter] = useState("ALL");

    // Modals & action states
    const [formModal, setFormModal] = useState({
        open: false,
        mode: "create",
        expense: null,
    });
    const [formSubmitting, setFormSubmitting] = useState(false);
    const [formError, setFormError] = useState("");

    const [detailExpense, setDetailExpense] = useState(null);
    const [detailDeleting, setDetailDeleting] = useState(false);
    const [detailError, setDetailError] = useState("");

    const [settleModal, setSettleModal] = useState({
        open: false,
        prefill: null,
    });
    const [settleSubmitting, setSettleSubmitting] = useState(false);
    const [settleError, setSettleError] = useState("");

    const [decidingSettlementId, setDecidingSettlementId] = useState(null);
    const [decisionNote, setDecisionNote] = useState("");

    // Merge avatar photos from `/members` with authoritative `/expense-members`
    const mergedMembers = useMemo(() => {
        const avatarById = new Map(
            (tripMembers || []).map((m) => [
                String(m.id ?? m.userId),
                m.profilePicture || m.pfp || "",
            ])
        );
        return (expenseMembers || []).map((em) => ({
            userId: Number(em.userId),
            name: em.name,
            role: em.role || "TRAVELLER",
            pfp: avatarById.get(String(em.userId)) || "",
        }));
    }, [expenseMembers, tripMembers]);

    const memberNameById = useMemo(
        () => new Map(mergedMembers.map((m) => [String(m.userId), m.name])),
        [mergedMembers]
    );

    const isCurrentUserMember = useMemo(
        () =>
            currentUserId !== null &&
            currentUserId !== undefined &&
            mergedMembers.some((m) => String(m.userId) === String(currentUserId)),
        [mergedMembers, currentUserId]
    );

    const pendingSettlements = useMemo(
        () =>
            Array.isArray(balances?.pendingSettlements)
                ? balances.pendingSettlements
                : (settlements || []).filter((s) => s.status === "PENDING"),
        [balances, settlements]
    );

    const myPendingStats = useMemo(() => {
        let pendingOweOut = 0;
        let pendingOwedToMe = 0;
        pendingSettlements.forEach((s) => {
            const amt = Number(s.amount || 0);
            if (String(s.sender?.userId) === String(currentUserId)) {
                pendingOweOut += amt;
            }
            if (String(s.receiver?.userId) === String(currentUserId)) {
                pendingOwedToMe += amt;
            }
        });
        return { pendingOweOut, pendingOwedToMe };
    }, [pendingSettlements, currentUserId]);

    // Users with unsettled balances or pending settlements (for "Pending Settlement" filter)
    const unsettledUserIds = useMemo(() => {
        const set = new Set();
        (balances?.members || []).forEach((m) => {
            if (Math.abs(Number(m.netBalance || 0)) > 0.005) {
                set.add(String(m.userId));
            }
        });
        pendingSettlements.forEach((s) => {
            if (s.sender?.userId) set.add(String(s.sender.userId));
            if (s.receiver?.userId) set.add(String(s.receiver.userId));
        });
        return set;
    }, [balances, pendingSettlements]);

    const filteredExpenses = useMemo(() => {
        return (expenses || []).filter((exp) => {
            if (
                categoryFilter !== "ALL" &&
                exp.category !== categoryFilter
            ) {
                return false;
            }
            if (filterMode === "PAID_BY_ME") {
                return String(exp.paidBy?.userId) === String(currentUserId);
            }
            if (filterMode === "INVOLVING_ME") {
                return (exp.shares || []).some(
                    (s) => String(s.userId) === String(currentUserId)
                );
            }
            if (filterMode === "PENDING_SETTLEMENT") {
                const payerUnsettled = unsettledUserIds.has(
                    String(exp.paidBy?.userId)
                );
                const participantUnsettled = (exp.shares || []).some((s) =>
                    unsettledUserIds.has(String(s.userId))
                );
                return payerUnsettled || participantUnsettled;
            }
            return true;
        });
    }, [expenses, categoryFilter, filterMode, currentUserId, unsettledUserIds]);

    // Personalized debtor/creditor suggestions derived from backend `/balances`
    const enrichedSuggestions = useMemo(() => {
        const raw = Array.isArray(balances?.suggestions)
            ? balances.suggestions
            : [];
        return raw.map((s) => ({
            ...s,
            fromName:
                memberNameById.get(String(s.fromUserId)) ||
                `Member #${s.fromUserId}`,
            toName:
                memberNameById.get(String(s.toUserId)) ||
                `Member #${s.toUserId}`,
        }));
    }, [balances, memberNameById]);

    const myDebtSuggestions = useMemo(
        () =>
            enrichedSuggestions.filter(
                (s) => String(s.fromUserId) === String(currentUserId)
            ),
        [enrichedSuggestions, currentUserId]
    );

    const owedToMeSuggestions = useMemo(
        () =>
            enrichedSuggestions.filter(
                (s) => String(s.toUserId) === String(currentUserId)
            ),
        [enrichedSuggestions, currentUserId]
    );

    const myPendingToConfirm = useMemo(
        () =>
            pendingSettlements.filter(
                (s) => String(s.receiver?.userId) === String(currentUserId)
            ),
        [pendingSettlements, currentUserId]
    );

    const netBalance = Number(summaryMe?.netBalance || 0);
    const totalPaid = Number(summaryMe?.totalPaid || 0);
    const totalShareOwed = Number(summaryMe?.totalShareOwed || 0);

    const handleFormSubmit = async (payload) => {
        if (!tripId || formSubmitting) return;
        setFormSubmitting(true);
        setFormError("");
        try {
            if (formModal.mode === "create") {
                const created = await createTripExpense(tripId, payload);
                setFormModal({ open: false, mode: "create", expense: null });
                onToast?.({
                    type: "success",
                    message: `Added expense "${created.title}" (${formatInr(
                        created.amount
                    )}).`,
                });
                onSessionEvent?.(
                    "expense",
                    `Recorded expense "${created.title}" (${formatInr(
                        created.amount
                    )}).`
                );
            } else {
                const updated = await updateTripExpense(
                    tripId,
                    formModal.expense.id,
                    payload
                );
                setFormModal({ open: false, mode: "create", expense: null });
                setDetailExpense(null);
                onToast?.({
                    type: "success",
                    message: `Updated expense "${updated.title}".`,
                });
                onSessionEvent?.("expense", `Updated expense "${updated.title}".`);
            }
            await onRefreshExpenses?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setFormError(
                extractApiErrorMessage(err, "Unable to save expense.")
            );
        } finally {
            setFormSubmitting(false);
        }
    };

    const handleOpenDetails = async (exp) => {
        setDetailError("");
        setDetailExpense(exp);
        try {
            const fresh = await fetchTripExpenseById(tripId, exp.id);
            setDetailExpense(fresh);
        } catch {
            // Retain list item snapshot if single fetch fails transiently
        }
    };

    const handleDeleteExpense = async (exp) => {
        if (!tripId || detailDeleting) return;
        setDetailDeleting(true);
        setDetailError("");
        try {
            await deleteTripExpense(tripId, exp.id);
            setDetailExpense(null);
            onToast?.({
                type: "success",
                message: `Deleted expense "${exp.title}".`,
            });
            onSessionEvent?.("expense", `Deleted expense "${exp.title}".`);
            await onRefreshExpenses?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setDetailError(
                extractApiErrorMessage(
                    err,
                    "Unable to delete this expense."
                )
            );
        } finally {
            setDetailDeleting(false);
        }
    };

    const handleRecordSettlement = async (payload) => {
        if (!tripId || settleSubmitting) return;
        setSettleSubmitting(true);
        setSettleError("");
        try {
            const recorded = await recordTripSettlement(tripId, payload);
            setSettleModal({ open: false, prefill: null });
            onToast?.({
                type: "success",
                message: `Settlement of ${formatInr(
                    recorded.amount
                )} submitted for ${recorded.receiver?.name}'s confirmation.`,
            });
            onSessionEvent?.(
                "settlement",
                `Sent settlement request of ${formatInr(recorded.amount)} to ${
                    recorded.receiver?.name
                }.`
            );
            await onRefreshExpenses?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            setSettleError(
                extractApiErrorMessage(
                    err,
                    "Unable to submit settlement request."
                )
            );
        } finally {
            setSettleSubmitting(false);
        }
    };

    const handleDecideSettlement = async (settlementId, confirm) => {
        if (!tripId || decidingSettlementId !== null) return;
        setDecidingSettlementId(settlementId);
        try {
            const updated = confirm
                ? await confirmTripSettlement(tripId, settlementId, decisionNote)
                : await rejectTripSettlement(tripId, settlementId, decisionNote);
            setDecisionNote("");
            onToast?.({
                type: "success",
                message: confirm
                    ? `Confirmed settlement of ${formatInr(
                          updated.amount
                      )} from ${updated.sender?.name}.`
                    : `Rejected settlement from ${updated.sender?.name}.`,
            });
            onSessionEvent?.(
                "settlement",
                `${confirm ? "Confirmed" : "Rejected"} settlement of ${formatInr(
                    updated.amount
                )} from ${updated.sender?.name}.`
            );
            await onRefreshExpenses?.();
        } catch (err) {
            if (err?.response?.status === 401) {
                onAuthExpired?.();
                return;
            }
            onToast?.({
                type: "error",
                message: extractApiErrorMessage(
                    err,
                    `Unable to ${confirm ? "confirm" : "reject"} settlement.`
                ),
            });
        } finally {
            setDecidingSettlementId(null);
        }
    };

    return (
        <div className="ts-ws-section-stack">
            {/* Section Action Header */}
            <section className="ts-ws-card">
                <div className="ts-ws-card-head">
                    <div>
                        <h2>Trip Expenses &amp; Settlements</h2>
                        <p>
                            Track shared bills, view category spending, and settle
                            balances with verified trip members.
                        </p>
                    </div>

                    <div className="ts-exp-head-actions">
                        <button
                            type="button"
                            className="ts-btn ts-btn--secondary ts-btn--sm"
                            disabled={loading}
                            onClick={onRefreshExpenses}
                        >
                            <LuRefreshCw size={14} />
                            <span>{loading ? "Refreshing..." : "Refresh"}</span>
                        </button>
                        {isCurrentUserMember && (
                            <>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--secondary ts-btn--sm"
                                    disabled={mergedMembers.length < 2}
                                    onClick={() => {
                                        setSettleError("");
                                        setSettleModal({
                                            open: true,
                                            prefill: myDebtSuggestions[0]
                                                ? {
                                                      receiverUserId:
                                                          myDebtSuggestions[0]
                                                              .toUserId,
                                                      amount: myDebtSuggestions[0]
                                                          .amount,
                                                  }
                                                : null,
                                        });
                                    }}
                                >
                                    <LuHandshake size={14} />
                                    <span>Record Settlement</span>
                                </button>
                                <button
                                    type="button"
                                    className="ts-btn ts-btn--primary ts-btn--sm"
                                    disabled={mergedMembers.length === 0}
                                    onClick={() => {
                                        setFormError("");
                                        setFormModal({
                                            open: true,
                                            mode: "create",
                                            expense: null,
                                        });
                                    }}
                                >
                                    <LuPlus size={15} />
                                    <span>Add Expense</span>
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {error && (
                    <div
                        className="ts-inline-alert is-error"
                        style={{ marginBottom: 14 }}
                    >
                        <LuCircleAlert size={18} />
                        <span>{error}</span>
                    </div>
                )}

                {!isCurrentUserMember && (
                    <div className="ts-exp-role-note">
                        <LuShieldCheck size={16} />
                        <span>
                            Monitoring view: only enrolled approved trip members
                            can record expenses or submit personal settlements.
                        </span>
                    </div>
                )}

                {/* Summary Metrics (Left) + Compact Category Donut Chart (Right) */}
                <div className="ts-exp-top-grid">
                    <div className="ts-exp-summary-grid">
                        <div className="ts-exp-stat-card">
                            <div className="ts-exp-stat-head">
                                <span>Paid by Me</span>
                                <span className="ts-exp-stat-icon">
                                    <LuWallet size={14} />
                                </span>
                            </div>
                            <strong>{formatInr(totalPaid)}</strong>
                            <small>Direct payments you recorded</small>
                        </div>

                        <div className="ts-exp-stat-card">
                            <div className="ts-exp-stat-head">
                                <span>My Expense Share</span>
                                <span className="ts-exp-stat-icon">
                                    <LuReceipt size={14} />
                                </span>
                            </div>
                            <strong>{formatInr(totalShareOwed)}</strong>
                            <small>Your split across trip expenses</small>
                        </div>

                        <div
                            className={`ts-exp-stat-card ${
                                netBalance > 0.005
                                    ? "is-positive"
                                    : netBalance < -0.005
                                    ? "is-negative"
                                    : ""
                            }`}
                        >
                            <div className="ts-exp-stat-head">
                                <span>My Net Balance</span>
                                <span className="ts-exp-stat-icon">
                                    {netBalance > 0.005 ? (
                                        <LuArrowDownLeft size={14} />
                                    ) : netBalance < -0.005 ? (
                                        <LuArrowUpRight size={14} />
                                    ) : (
                                        <LuScale size={14} />
                                    )}
                                </span>
                            </div>
                            <strong>{formatInr(netBalance)}</strong>
                            <small>
                                {netBalance > 0.005
                                    ? `You are owed ${formatInr(netBalance)}`
                                    : netBalance < -0.005
                                    ? `You owe ${formatInr(Math.abs(netBalance))}`
                                    : "All settled up"}
                            </small>
                        </div>

                        <div className="ts-exp-stat-card">
                            <div className="ts-exp-stat-head">
                                <span>Pending Settlements</span>
                                <span className="ts-exp-stat-icon">
                                    <LuClock size={14} />
                                </span>
                            </div>
                            <strong>
                                {myPendingStats.pendingOweOut > 0
                                    ? formatInr(myPendingStats.pendingOweOut)
                                    : formatInr(myPendingStats.pendingOwedToMe)}
                            </strong>
                            <small>
                                {myPendingToConfirm.length > 0
                                    ? `${myPendingToConfirm.length} awaiting your confirmation`
                                    : myPendingStats.pendingOweOut > 0
                                    ? "Sent • awaiting confirmation"
                                    : netBalance < -0.005
                                    ? `Outstanding debt: ${formatInr(
                                          Math.abs(netBalance)
                                      )}`
                                    : netBalance > 0.005
                                    ? `Pending owed to you: ${formatInr(
                                          netBalance
                                      )}`
                                    : "No pending settlements"}
                            </small>
                        </div>
                    </div>

                    <CategoryDonutChart
                        analytics={analytics}
                        loading={loading}
                    />
                </div>
            </section>

            {/* Recent Expenses & Balances/Settlements Side-by-Side Workspace */}
            <div className="ts-exp-workspace-grid">
                {/* Expense History Card */}
                <section className="ts-ws-card">
                    <div className="ts-ws-card-head">
                        <div>
                            <h3>Recent Expenses</h3>
                            <p>
                                Select an expense to inspect participant shares or
                                edit.
                            </p>
                        </div>
                    </div>

                    <div className="ts-exp-filters-bar">
                        <div className="ts-exp-filter-pills" role="tablist">
                            {FILTER_OPTIONS.map((opt) => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={filterMode === opt.id}
                                    className={`ts-exp-filter-pill ${
                                        filterMode === opt.id ? "is-active" : ""
                                    }`}
                                    onClick={() => setFilterMode(opt.id)}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>

                        <select
                            className="ts-exp-cat-select"
                            aria-label="Filter expenses by category"
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                        >
                            <option value="ALL">All Categories</option>
                            {EXPENSE_CATEGORIES.map((cat) => (
                                <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {loading && expenses.length === 0 ? (
                        <div className="ts-skeleton" style={{ height: 180 }} />
                    ) : filteredExpenses.length === 0 ? (
                        <div className="ts-ws-empty-box">
                            <LuReceipt size={24} />
                            <p>
                                {expenses.length === 0
                                    ? "No expenses have been recorded for this trip yet."
                                    : "No expenses match your selected filters."}
                            </p>
                        </div>
                    ) : (
                        <div className="ts-exp-list">
                            {filteredExpenses.map((exp) => {
                                const catMeta = CATEGORY_MAP[exp.category] || {
                                    name: exp.categoryName || exp.category,
                                    color: "#64748b",
                                };
                                const myShare = (exp.shares || []).find(
                                    (s) =>
                                        String(s.userId) ===
                                        String(currentUserId)
                                );
                                return (
                                    <button
                                        key={exp.id}
                                        type="button"
                                        className="ts-exp-item-row"
                                        onClick={() => handleOpenDetails(exp)}
                                    >
                                        <span
                                            className="ts-exp-item-icon"
                                            style={{
                                                color: catMeta.color,
                                                background: `${catMeta.color}18`,
                                            }}
                                        >
                                            <CategoryIcon
                                                category={exp.category}
                                                size={18}
                                            />
                                        </span>

                                        <div className="ts-exp-item-main">
                                            <div className="ts-exp-item-title-line">
                                                <strong>{exp.title}</strong>
                                                <span className="ts-exp-item-cat">
                                                    {exp.categoryName ||
                                                        catMeta.name}
                                                </span>
                                            </div>
                                            <div className="ts-exp-item-meta">
                                                <span>
                                                    Paid by{" "}
                                                    {exp.paidBy?.name || "Member"}
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    {formatDate(exp.expenseDate)}
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    {(exp.shares || []).length}{" "}
                                                    {(exp.shares || []).length ===
                                                    1
                                                        ? "member"
                                                        : "members"}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="ts-exp-item-amounts">
                                            <strong>
                                                {formatInr(exp.amount)}
                                            </strong>
                                            <span>
                                                {myShare
                                                    ? `Your share: ${formatInr(
                                                          myShare.amount
                                                      )}`
                                                    : "Not involved"}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Balances & Settlements Card */}
                <section className="ts-ws-card">
                    <div className="ts-ws-card-head">
                        <div>
                            <h3>Balances &amp; Settlements</h3>
                            <p>
                                Who owes whom and receiver-confirmed settlement
                                history.
                            </p>
                        </div>
                    </div>

                    {/* Pending Confirmations for Logged-in Receiver */}
                    {myPendingToConfirm.length > 0 && (
                        <div className="ts-exp-confirm-box">
                            <div className="ts-exp-confirm-head">
                                <strong>
                                    Pending Confirmations ({myPendingToConfirm.length})
                                </strong>
                                <span>Verify payment before confirming</span>
                            </div>

                            <input
                                type="text"
                                className="ts-exp-note-input"
                                placeholder="Optional confirmation/rejection note..."
                                value={decisionNote}
                                onChange={(e) => setDecisionNote(e.target.value)}
                                maxLength={1000}
                            />

                            <div className="ts-exp-pending-list">
                                {myPendingToConfirm.map((s) => (
                                    <div
                                        key={s.id}
                                        className="ts-exp-pending-row"
                                    >
                                        <div>
                                            <strong>
                                                {s.sender?.name} paid you{" "}
                                                {formatInr(s.amount)}
                                            </strong>
                                            <span>
                                                {PAYMENT_LABELS[
                                                    s.paymentMethod
                                                ] || s.paymentMethod}{" "}
                                                • {formatDate(s.paymentDate)}
                                                {s.referenceNote
                                                    ? ` • ${s.referenceNote}`
                                                    : ""}
                                            </span>
                                        </div>

                                        <div className="ts-exp-pending-btns">
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--teal ts-btn--sm"
                                                disabled={
                                                    decidingSettlementId === s.id
                                                }
                                                onClick={() =>
                                                    handleDecideSettlement(
                                                        s.id,
                                                        true
                                                    )
                                                }
                                            >
                                                <LuCheck size={14} />
                                                <span>Confirm</span>
                                            </button>
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--secondary ts-btn--sm ts-btn-danger-outline"
                                                disabled={
                                                    decidingSettlementId === s.id
                                                }
                                                onClick={() =>
                                                    handleDecideSettlement(
                                                        s.id,
                                                        false
                                                    )
                                                }
                                            >
                                                <LuX size={14} />
                                                <span>Reject</span>
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Personalized Suggested Settlements */}
                    <div className="ts-exp-subblock">
                        <h4>Suggested Settlements</h4>
                        {myDebtSuggestions.length === 0 &&
                        owedToMeSuggestions.length === 0 &&
                        enrichedSuggestions.length === 0 ? (
                            <p className="ts-exp-muted-note">
                                Everyone&apos;s balances are currently settled.
                            </p>
                        ) : (
                            <div className="ts-exp-suggestions-list">
                                {myDebtSuggestions.map((s, idx) => (
                                    <div
                                        key={`owe-${idx}`}
                                        className="ts-exp-balance-row is-owe"
                                    >
                                        <div>
                                            <strong>
                                                You owe {s.toName}
                                            </strong>
                                            <span>
                                                Suggested settlement:{" "}
                                                {formatInr(s.amount)}
                                            </span>
                                        </div>
                                        {isCurrentUserMember && (
                                            <button
                                                type="button"
                                                className="ts-btn ts-btn--primary ts-btn--sm"
                                                onClick={() => {
                                                    setSettleError("");
                                                    setSettleModal({
                                                        open: true,
                                                        prefill: {
                                                            receiverUserId:
                                                                s.toUserId,
                                                            amount: s.amount,
                                                        },
                                                    });
                                                }}
                                            >
                                                Settle Up
                                            </button>
                                        )}
                                    </div>
                                ))}

                                {owedToMeSuggestions.map((s, idx) => (
                                    <div
                                        key={`owed-${idx}`}
                                        className="ts-exp-balance-row is-owed"
                                    >
                                        <div>
                                            <strong>
                                                {s.fromName} owes you
                                            </strong>
                                            <span>
                                                Outstanding:{" "}
                                                {formatInr(s.amount)}
                                            </span>
                                        </div>
                                        <span className="ts-exp-owed-pill">
                                            Incoming
                                        </span>
                                    </div>
                                ))}

                                {myDebtSuggestions.length === 0 &&
                                    owedToMeSuggestions.length === 0 &&
                                    enrichedSuggestions.map((s, idx) => (
                                        <div
                                            key={`other-${idx}`}
                                            className="ts-exp-balance-row"
                                        >
                                            <div>
                                                <strong>
                                                    {s.fromName} → {s.toName}
                                                </strong>
                                                <span>
                                                    {formatInr(s.amount)}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
                    </div>

                    {/* Settlement History */}
                    <div className="ts-exp-subblock">
                        <h4>Settlement History</h4>
                        {settlements.length === 0 ? (
                            <p className="ts-exp-muted-note">
                                No settlement records submitted yet.
                            </p>
                        ) : (
                            <div className="ts-exp-history-list">
                                {settlements.map((s) => (
                                    <div
                                        key={s.id}
                                        className="ts-exp-history-row"
                                    >
                                        <div className="ts-exp-history-main">
                                            <div className="ts-exp-history-parties">
                                                <strong>
                                                    {s.sender?.name}
                                                </strong>
                                                <LuArrowRight size={13} />
                                                <strong>
                                                    {s.receiver?.name}
                                                </strong>
                                            </div>
                                            <span>
                                                {PAYMENT_LABELS[
                                                    s.paymentMethod
                                                ] || s.paymentMethod}{" "}
                                                • {formatDate(s.paymentDate)}
                                                {s.referenceNote
                                                    ? ` • ${s.referenceNote}`
                                                    : ""}
                                            </span>
                                        </div>

                                        <div className="ts-exp-history-right">
                                            <strong>
                                                {formatInr(s.amount)}
                                            </strong>
                                            <span
                                                className={`ts-exp-settle-badge is-${(
                                                    s.status || "PENDING"
                                                ).toLowerCase()}`}
                                            >
                                                {s.status}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </section>
            </div>

            {/* Trip Admin Read-Only Oversight Section */}
            {isTripAdmin && (
                <section className="ts-ws-card ts-exp-admin-card">
                    <div className="ts-ws-card-head">
                        <div>
                            <span className="ts-section-kicker">
                                Trip Admin Overview
                            </span>
                            <h3>Expedition Financial Summary &amp; Contributions</h3>
                            <p>
                                Monitor total trip spending, member contributions,
                                and pending settlements without altering personal
                                payments.
                            </p>
                        </div>
                        <span className="ts-exp-admin-pill">
                            <LuUsers size={14} />
                            <span>
                                {expenses.length} expenses •{" "}
                                {pendingSettlements.length} pending settlements
                            </span>
                        </span>
                    </div>

                    <div className="ts-exp-admin-grid">
                        <div>
                            <h4>Category Totals</h4>
                            {Number(analytics?.totalSpent || 0) <= 0 ? (
                                <p className="ts-exp-muted-note">
                                    No trip expenses recorded yet.
                                </p>
                            ) : (
                                <div className="ts-exp-admin-table-wrap">
                                    <table className="ts-exp-admin-table">
                                        <thead>
                                            <tr>
                                                <th>Category</th>
                                                <th>Spent</th>
                                                <th>Share</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(analytics?.categories || []).map(
                                                (cat) => (
                                                    <tr key={cat.categoryId}>
                                                        <td>
                                                            {cat.categoryName}
                                                        </td>
                                                        <td>
                                                            <strong>
                                                                {formatInr(
                                                                    cat.totalAmount
                                                                )}
                                                            </strong>
                                                        </td>
                                                        <td>
                                                            {Number(
                                                                cat.percentage ||
                                                                    0
                                                            ).toFixed(1)}
                                                            %
                                                        </td>
                                                    </tr>
                                                )
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div>
                            <h4>Participant Contributions &amp; Balances</h4>
                            {(balances?.members || []).length === 0 ? (
                                <p className="ts-exp-muted-note">
                                    Participant ledger will populate once an
                                    expense is added.
                                </p>
                            ) : (
                                <div className="ts-exp-admin-table-wrap">
                                    <table className="ts-exp-admin-table">
                                        <thead>
                                            <tr>
                                                <th>Member</th>
                                                <th>Paid</th>
                                                <th>Share</th>
                                                <th>Net</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {(balances?.members || []).map(
                                                (m) => {
                                                    const net = Number(
                                                        m.netBalance || 0
                                                    );
                                                    return (
                                                        <tr key={m.userId}>
                                                            <td>
                                                                <strong>
                                                                    {m.name}
                                                                </strong>
                                                            </td>
                                                            <td>
                                                                {formatInr(
                                                                    m.totalPaid
                                                                )}
                                                            </td>
                                                            <td>
                                                                {formatInr(
                                                                    m.totalShareOwed
                                                                )}
                                                            </td>
                                                            <td
                                                                className={
                                                                    net > 0.005
                                                                        ? "is-pos"
                                                                        : net <
                                                                          -0.005
                                                                        ? "is-neg"
                                                                        : ""
                                                                }
                                                            >
                                                                <strong>
                                                                    {formatInr(
                                                                        net
                                                                    )}
                                                                </strong>
                                                            </td>
                                                        </tr>
                                                    );
                                                }
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* Add / Edit Expense Modal */}
            {formModal.open && (
                <ExpenseFormModal
                    mode={formModal.mode}
                    initialExpense={formModal.expense}
                    members={mergedMembers}
                    currentUserId={currentUserId}
                    submitting={formSubmitting}
                    apiError={formError}
                    onClose={() =>
                        setFormModal({ open: false, mode: "create", expense: null })
                    }
                    onSubmit={handleFormSubmit}
                />
            )}

            {/* Expense Details Modal */}
            {detailExpense && (
                <ExpenseDetailsModal
                    expense={detailExpense}
                    currentUserId={currentUserId}
                    deleting={detailDeleting}
                    actionError={detailError}
                    onClose={() => {
                        setDetailExpense(null);
                        setDetailError("");
                    }}
                    onEdit={(exp) => {
                        setDetailExpense(null);
                        setFormError("");
                        setFormModal({
                            open: true,
                            mode: "edit",
                            expense: exp,
                        });
                    }}
                    onDelete={handleDeleteExpense}
                />
            )}

            {/* Record Settlement Modal */}
            {settleModal.open && (
                <SettlementFormModal
                    members={mergedMembers}
                    currentUserId={currentUserId}
                    suggestions={myDebtSuggestions}
                    prefill={settleModal.prefill}
                    submitting={settleSubmitting}
                    apiError={settleError}
                    onClose={() =>
                        setSettleModal({ open: false, prefill: null })
                    }
                    onSubmit={handleRecordSettlement}
                />
            )}
        </div>
    );
}

export default TripExpensesSection;
